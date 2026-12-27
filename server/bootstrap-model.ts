import { normalizeRole, type Role } from "../src/permissions-model";

export interface BootstrapSecretRef {
    env?: string;
    file?: string;
}

export interface BootstrapUser {
    username: string;
    role: Role;
    password: BootstrapSecretRef;
}

export interface BootstrapMonitorGroup {
    name: string;
    config: Record<string, unknown>;
}

export interface BootstrapMonitor {
    name: string;
    groupName: string | null;
    config: Record<string, unknown>;
}

export interface BootstrapConfig {
    version: 1;
    users: BootstrapUser[];
    monitorGroups: BootstrapMonitorGroup[];
    monitors: BootstrapMonitor[];
}

export interface ResolvedBootstrapUser {
    username: string;
    role: Role;
    password: string;
}

export interface BootstrapSecretSource {
    getEnv(name: string): string | undefined;
    readFile(path: string): string;
}

const TOP_LEVEL_KEYS = new Set(["version", "users", "monitorGroups", "monitors"]);

/**
 * Throw an error that points at the invalid YAML location without echoing
 * secret values.
 * @param path YAML path
 * @param message What is wrong
 * @returns Never
 */
function invalid(path: string, message: string): never {
    throw new Error(`Invalid bootstrap configuration at ${path}: ${message}`);
}

/**
 * @param value Candidate mapping
 * @returns Whether value is a non-array object
 */
function isMapping(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate a username and return its trimmed form.
 * @param value Raw username
 * @param path YAML path
 * @returns Clean username
 */
function readUsername(value: unknown, path: string): string {
    if (typeof value !== "string" || value.trim() === "") {
        invalid(path, "username must be a non-empty string.");
    }

    const username = value.trim();

    if (username.length > 255) {
        invalid(path, "username must be at most 255 characters.");
    }

    return username;
}

/**
 * Parse one password reference. Inline passwords are deliberately rejected.
 * @param value Raw password property
 * @param path YAML path
 * @returns Secret reference
 */
function readPasswordRef(value: unknown, path: string): BootstrapSecretRef {
    if (!isMapping(value)) {
        invalid(path, "use a password reference such as { env: UPTIMEX_ADMIN_PASSWORD }.");
    }

    const keys = Object.keys(value);
    const invalidKeys = keys.filter((key) => key !== "env" && key !== "file");

    if (invalidKeys.length > 0) {
        invalid(path, `unknown key "${invalidKeys[0]}"; use env or file.`);
    }

    if (keys.length !== 1) {
        invalid(path, "specify exactly one of env or file.");
    }

    const source = keys[0];
    const name = value[source];

    if (typeof name !== "string" || name.trim() === "") {
        invalid(`${path}.${source}`, "must be a non-empty string.");
    }

    return { [source]: name } as BootstrapSecretRef;
}

/**
 * Parse and structurally validate a bootstrap document. This is pure: it does
 * not read files or environment variables. Resolve secret references with
 * `resolveBootstrapUsers` before writing anything.
 * @param value Parsed YAML value
 * @returns Validated bootstrap configuration
 */
export function parseBootstrapConfig(value: unknown): BootstrapConfig {
    if (!isMapping(value)) {
        invalid("$", "must be a mapping.");
    }

    for (const key of Object.keys(value)) {
        if (!TOP_LEVEL_KEYS.has(key)) {
            invalid(`$.${key}`, "unknown key.");
        }
    }

    if (value.version !== undefined && value.version !== 1) {
        invalid("$.version", "only version 1 is supported.");
    }

    if (!Array.isArray(value.users)) {
        invalid("$.users", "must be a list with at least one admin user.");
    }
    if (value.users.length === 0) {
        invalid("$.users", "must define at least one admin user.");
    }

    const usernames = new Set<string>();
    const users = value.users.map((raw, index): BootstrapUser => {
        const path = `$.users[${index}]`;

        if (!isMapping(raw)) {
            invalid(path, "must be a mapping.");
        }

        const username = readUsername(raw.username, `${path}.username`);
        const key = username.toLowerCase();

        if (usernames.has(key)) {
            invalid(`${path}.username`, `duplicate username "${username}".`);
        }
        usernames.add(key);

        const role = normalizeRole(raw.role);
        if (role === null) {
            invalid(`${path}.role`, "must be exactly viewer, editor or admin.");
        }

        return {
            username,
            role,
            password: readPasswordRef(raw.password, `${path}.password`),
        };
    });

    if (!users.some((user) => user.role === "admin")) {
        invalid("$.users", "must include at least one admin user.");
    }

    const rawGroups = value.monitorGroups ?? [];
    if (!Array.isArray(rawGroups)) {
        invalid("$.monitorGroups", "must be a list.");
    }

    const groupNames = new Set<string>();
    const monitorGroups = rawGroups.map((raw, index): BootstrapMonitorGroup => {
        const path = `$.monitorGroups[${index}]`;

        if (!isMapping(raw)) {
            invalid(path, "must be a mapping.");
        }

        if (raw.type !== undefined && raw.type !== "group") {
            invalid(`${path}.type`, 'must be "group" when it is set.');
        }
        if (raw.parent !== undefined && raw.parent !== null) {
            invalid(`${path}.parent`, "nested bootstrap groups are not supported.");
        }
        if (raw.group !== undefined && raw.group !== null) {
            invalid(`${path}.group`, "nested bootstrap groups are not supported.");
        }

        const name = readUsername(raw.name, `${path}.name`);
        if (groupNames.has(name)) {
            invalid(`${path}.name`, `duplicate monitor group "${name}".`);
        }
        groupNames.add(name);

        const config = { ...raw };
        delete config.type;
        delete config.parent;
        delete config.group;

        return { name, config };
    });

    const rawMonitors = value.monitors ?? [];
    if (!Array.isArray(rawMonitors)) {
        invalid("$.monitors", "must be a list.");
    }

    const monitors = rawMonitors.map((raw, index): BootstrapMonitor => {
        const path = `$.monitors[${index}]`;

        if (!isMapping(raw)) {
            invalid(path, "must be a mapping.");
        }

        const name = readUsername(raw.name, `${path}.name`);

        if (raw.type === "group") {
            invalid(`${path}.type`, "define group monitors under monitorGroups instead.");
        }

        const group = raw.group ?? raw.parent;
        if (raw.group !== undefined && raw.parent !== undefined && raw.group !== raw.parent) {
            invalid(path, "group and parent disagree.");
        }

        let groupName: string | null = null;
        if (group !== undefined && group !== null && group !== "") {
            if (typeof group !== "string") {
                invalid(`${path}.group`, "must reference a monitorGroups name.");
            }
            groupName = group.trim();
            if (!groupNames.has(groupName)) {
                invalid(`${path}.group`, `monitor group "${groupName}" is not declared in monitorGroups.`);
            }
        }

        const config = { ...raw };
        delete config.group;
        delete config.parent;

        return { name, groupName, config };
    });

    return {
        version: 1,
        users,
        monitorGroups,
        monitors,
    };
}

/**
 * Resolve password references after all structural checks succeeded. Errors
 * mention only the reference name/path, never a secret.
 * @param users Validated users
 * @param source Environment and file readers
 * @returns Users with plain-text passwords ready for Better Auth
 */
export function resolveBootstrapUsers(
    users: BootstrapUser[],
    source: BootstrapSecretSource
): ResolvedBootstrapUser[] {
    return users.map((user, index) => {
        const path = `$.users[${index}].password`;

        if (user.password.env !== undefined) {
            const value = source.getEnv(user.password.env);

            if (value === undefined || value === "") {
                invalid(`${path}.env`, `environment variable "${user.password.env}" is not set or is empty.`);
            }

            return { username: user.username, role: user.role, password: value };
        }

        let value: string;
        try {
            value = source.readFile(user.password.file as string);
        } catch (error) {
            invalid(`${path}.file`, `could not read secret file "${user.password.file}".`);
        }

        if (value.trim() === "") {
            invalid(`${path}.file`, `secret file "${user.password.file}" is empty.`);
        }

        // Secret files commonly end with a newline.
        return { username: user.username, role: user.role, password: value.trim() };
    });
}
