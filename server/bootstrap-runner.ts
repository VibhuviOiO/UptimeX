import crypto from "node:crypto";
import fs from "node:fs";
import yaml from "js-yaml";
import { R } from "redbean-node";
import { log } from "../src/util";
import { env } from "./env";
import { Settings } from "./settings";
import { hasUser } from "./routers/better-auth-router";
import { parseBootstrapConfig, resolveBootstrapUsers } from "./bootstrap-model";
import type { BootstrapConfig, BootstrapSecretSource } from "./bootstrap-model";
import { normalizeImportedMonitor } from "./monitor-import";
import { createUserAccount, removeUserAccounts } from "./user-accounts";

export const BOOTSTRAP_FILE_ENV = "BOOTSTRAP_FILE";
export const BOOTSTRAP_STATE_KEY = "bootstrapState";
const MAX_BOOTSTRAP_BYTES = 5 * 1024 * 1024;

export interface BootstrapAddMonitor {
    (monitor: Record<string, any>, ownerId: string): Promise<{ id: number }>;
}

export interface ApplyBootstrapOptions {
    addMonitor: BootstrapAddMonitor;
    getEnv?: BootstrapSecretSource["getEnv"];
    readFile?: BootstrapSecretSource["readFile"];
}

export interface BootstrapResult {
    applied: boolean;
    reason?: "already-initialized" | "changed-file";
    checksum?: string;
    users?: number;
    monitorGroups?: number;
    monitors?: number;
}

interface PreparedMonitor {
    name: string;
    groupName: string | null;
    payload: Record<string, any>;
    desiredActive: boolean;
}

interface PreparedGroup {
    name: string;
    payload: Record<string, any>;
    desiredActive: boolean;
}

/**
 * Read the configured bootstrap file path, if any.
 * @returns Absolute or relative path from UPTIMEX_BOOTSTRAP_FILE
 */
export function getBootstrapFilePath(): string | undefined {
    const filePath = env(BOOTSTRAP_FILE_ENV);

    return filePath?.trim() ? filePath : undefined;
}

/**
 * Parse a bootstrap document and resolve its secret references without
 * writing anything. Exported for tests and future dry-run commands.
 * @param content YAML text
 * @param options Optional readers for environment and files
 * @returns Parsed configuration and resolved users
 */
export function prepareBootstrap(
    content: string,
    options: Pick<ApplyBootstrapOptions, "getEnv" | "readFile"> = {}
) {
    if (Buffer.byteLength(content, "utf8") > MAX_BOOTSTRAP_BYTES) {
        throw new Error("The bootstrap file is larger than 5 MB.");
    }

    let document: unknown;
    try {
        document = yaml.load(content, { schema: yaml.JSON_SCHEMA });
    } catch (error) {
        throw new Error(`Invalid bootstrap YAML: ${(error as Error).message}`);
    }

    const config = parseBootstrapConfig(document);
    const resolvedUsers = resolveBootstrapUsers(config.users, {
        getEnv: options.getEnv ?? ((name) => process.env[name]),
        readFile: options.readFile ?? ((filePath) => fs.readFileSync(filePath, "utf8")),
    });
    const preparedGroups = prepareGroups(config);
    const preparedMonitors = prepareMonitors(config);

    return { config, resolvedUsers, preparedGroups, preparedMonitors };
}

/**
 * Validate every group monitor before any DB mutation.
 * @param config Parsed configuration
 * @returns Normalized, temporarily inactive group payloads
 */
function prepareGroups(config: BootstrapConfig): PreparedGroup[] {
    return config.monitorGroups.map((group, index) => {
        try {
            const payload = normalizeImportedMonitor({
                ...group.config,
                name: group.name,
                type: "group",
                parent: null,
            });
            const desiredActive = payload.active !== false;
            payload.active = false;

            return { name: group.name, payload, desiredActive };
        } catch (error) {
            throw new Error(
                `Invalid bootstrap configuration at $.monitorGroups[${index}]: ${(error as Error).message}`
            );
        }
    });
}

/**
 * Validate every service monitor before any DB mutation.
 * @param config Parsed configuration
 * @returns Normalized, temporarily inactive monitor payloads
 */
function prepareMonitors(config: BootstrapConfig): PreparedMonitor[] {
    return config.monitors.map((monitor, index) => {
        try {
            const payload = normalizeImportedMonitor({
                ...monitor.config,
                name: monitor.name,
                parent: null,
            });
            const desiredActive = payload.active !== false;
            payload.active = false;

            return { name: monitor.name, groupName: monitor.groupName, payload, desiredActive };
        } catch (error) {
            throw new Error(
                `Invalid bootstrap configuration at $.monitors[${index}]: ${(error as Error).message}`
            );
        }
    });
}

/**
 * Delete monitor rows created by the current, failed bootstrap attempt.
 * None are active yet, so no running monitor has to be stopped.
 * @param ids Created monitor ids, newest last
 * @returns Resolves after best-effort cleanup
 */
async function rollbackMonitors(ids: number[]): Promise<void> {
    for (const id of [...ids].reverse()) {
        for (const table of ["monitor_tag", "monitor_notification", "monitor_tls_info"]) {
            if (await R.knex.schema.hasTable(table)) {
                await R.knex(table).where({ monitor_id: id }).del();
            }
        }
        await R.knex("monitor").where({ id }).del();
    }
}

interface BootstrapState {
    status?: "applying" | "applied";
    checksum?: string;
    appliedAt?: string;
    startedAt?: string;
    users?: number;
    monitorGroups?: number;
    monitors?: number;
}

/**
 * Read the bootstrap state directly, bypassing the settings cache. The cache
 * can still hold a null from before the claim row was inserted.
 * @returns Stored state or null
 */
async function readBootstrapState(): Promise<BootstrapState | null> {
    const row = await R.knex("setting").where({ key: BOOTSTRAP_STATE_KEY }).first("value");

    if (!row?.value) {
        return null;
    }

    try {
        const parsed = JSON.parse(row.value);
        return parsed && typeof parsed === "object" ? parsed : null;
    } catch (error) {
        return null;
    }
}

/**
 * Interpret an already stored bootstrap state. An unfinished apply is never
 * treated as success, because its partial rows may still exist.
 * @param state Stored state
 * @param checksum Current file checksum
 * @returns Result for an applied state
 */
function resultForExistingState(state: BootstrapState, checksum: string): BootstrapResult {
    if (state.status === "applying") {
        throw new Error(
            "A previous bootstrap attempt did not complete. Restore a clean database and clear the bootstrapState setting before retrying."
        );
    }

    if (state.checksum !== checksum) {
        log.warn("bootstrap", "The bootstrap file changed after it was applied; ignoring the new contents.");
        return { applied: false, reason: "changed-file", checksum };
    }

    return { applied: false, reason: "already-initialized", checksum };
}

/**
 * Atomically claim the one-shot bootstrap by inserting its unique state row.
 * @param checksum File checksum
 * @returns True when this caller owns the bootstrap
 */
async function claimBootstrap(checksum: string): Promise<boolean> {
    try {
        await R.knex("setting").insert({
            key: BOOTSTRAP_STATE_KEY,
            value: JSON.stringify({
                status: "applying",
                checksum,
                startedAt: new Date().toISOString(),
            }),
            type: "bootstrap",
        });
        Settings.deleteCache([BOOTSTRAP_STATE_KEY]);
        return true;
    } catch (error) {
        // The unique key means another process claimed it first. Distinguish that
        // from a real database error by checking whether a state now exists.
        if (await readBootstrapState()) {
            return false;
        }
        throw error;
    }
}

/**
 * Apply a parsed bootstrap document to an empty database. Kept separate from
 * file reading so tests can exercise it without starting the whole server.
 * @param content YAML text
 * @param options Add-monitor implementation and optional secret readers
 * @returns Whether the bootstrap ran or was ignored
 */
export async function applyBootstrap(
    content: string,
    options: ApplyBootstrapOptions
): Promise<BootstrapResult> {
    const checksum = crypto.createHash("sha256").update(content).digest("hex");
    const previous = await readBootstrapState();

    if (previous) {
        return resultForExistingState(previous, checksum);
    }

    if (await hasUser()) {
        log.info("bootstrap", "UptimeX is already initialized; ignoring the bootstrap file.");
        return { applied: false, reason: "already-initialized", checksum };
    }

    const { config, resolvedUsers, preparedGroups, preparedMonitors } = prepareBootstrap(content, options);
    const admin = resolvedUsers.find((user) => user.role === "admin");

    if (!admin) {
        // parseBootstrapConfig already enforces this; keep the guard for direct callers.
        throw new Error("Bootstrap requires an admin user.");
    }

    if (!(await claimBootstrap(checksum))) {
        const current = await readBootstrapState();
        if (current) {
            return resultForExistingState(current, checksum);
        }
        throw new Error("Bootstrap is already in progress.");
    }

    const createdUserIds: string[] = [];
    const createdMonitorIds: number[] = [];

    try {
        for (const user of resolvedUsers) {
            const created = await createUserAccount(user.username, user.password, user.role);
            createdUserIds.push(created.id);
        }

        const adminId = createdUserIds[resolvedUsers.findIndex((user) => user.username === admin.username)];
        const groupIDs = new Map<string, number>();

        for (const group of preparedGroups) {
            const bean = await options.addMonitor(group.payload, adminId);
            createdMonitorIds.push(bean.id);
            groupIDs.set(group.name, bean.id);
        }

        for (const monitor of preparedMonitors) {
            monitor.payload.parent = monitor.groupName ? groupIDs.get(monitor.groupName) : null;
            const bean = await options.addMonitor(monitor.payload, adminId);
            createdMonitorIds.push(bean.id);
        }

        // Monitors were created inactive so a failed file never starts checks
        // against a half-applied configuration. startMonitors() picks up the
        // active ones after the HTTP server starts.
        for (const group of preparedGroups) {
            if (!group.desiredActive) {
                continue;
            }
            await R.exec("UPDATE monitor SET active = true WHERE id = ?", [
                groupIDs.get(group.name) as number,
            ]);
        }
        for (let i = 0; i < preparedMonitors.length; i++) {
            if (preparedMonitors[i].desiredActive) {
                const id = createdMonitorIds[preparedGroups.length + i];
                await R.exec("UPDATE monitor SET active = true WHERE id = ?", [id]);
            }
        }

        await Settings.set(
            BOOTSTRAP_STATE_KEY,
            {
                status: "applied",
                checksum,
                appliedAt: new Date().toISOString(),
                users: resolvedUsers.length,
                monitorGroups: preparedGroups.length,
                monitors: preparedMonitors.length,
            },
            "bootstrap"
        );

        log.info(
            "bootstrap",
            `Applied bootstrap: ${resolvedUsers.length} user(s), ${preparedGroups.length} monitor group(s), ${preparedMonitors.length} monitor(s).`
        );

        return {
            applied: true,
            checksum,
            users: resolvedUsers.length,
            monitorGroups: preparedGroups.length,
            monitors: preparedMonitors.length,
        };
    } catch (error) {
        let rollbackComplete = true;
        try {
            await rollbackMonitors(createdMonitorIds);
        } catch (rollbackError) {
            rollbackComplete = false;
            log.error("bootstrap", `Failed to roll back bootstrap monitors: ${(rollbackError as Error).message}`);
        }
        try {
            await removeUserAccounts(createdUserIds);
        } catch (rollbackError) {
            rollbackComplete = false;
            log.error("bootstrap", `Failed to roll back bootstrap users: ${(rollbackError as Error).message}`);
        }

        if (rollbackComplete) {
            await R.knex("setting").where({ key: BOOTSTRAP_STATE_KEY }).del();
            Settings.deleteCache([BOOTSTRAP_STATE_KEY]);
        }

        throw new Error(
            `Failed to apply bootstrap${
                rollbackComplete
                    ? ""
                    : "; rollback was incomplete. Restore a clean database and clear the bootstrapState setting before retrying."
            }: ${(error as Error).message}`
        );
    }
}

/**
 * Apply the file configured in UPTIMEX_BOOTSTRAP_FILE. No file means no-op.
 * @param options Add-monitor implementation
 * @returns Bootstrap result
 */
export async function initBootstrapFromEnv(options: ApplyBootstrapOptions): Promise<BootstrapResult> {
    const filePath = getBootstrapFilePath();

    if (!filePath) {
        return { applied: false };
    }

    let content: string;
    try {
        const stat = fs.statSync(filePath);
        if (stat.size > MAX_BOOTSTRAP_BYTES) {
            throw new Error("The bootstrap file is larger than 5 MB.");
        }
        content = fs.readFileSync(filePath, "utf8");
    } catch (error) {
        throw new Error(`Cannot read bootstrap file "${filePath}": ${(error as Error).message}`);
    }

    const result = await applyBootstrap(content, options);
    log.info("bootstrap", `Using bootstrap file: ${filePath}`);
    return result;
}
