import type { Socket } from "socket.io";
import { R } from "redbean-node";
import { log } from "../src/util";
import { can, normalizeRole, type Permission, type Role } from "../src/permissions-model";
import { Settings } from "./settings";

/**
 * Socket fields UptimeX adds after authenticating the connection.
 */
export type AuthSocket = Socket & {
    userID?: string;
    session?: { user?: { role?: unknown } } | null;
    authDisabled?: boolean;
    role?: Role;
};

/**
 * Capability required for each authenticated socket event.
 * `null` means any authenticated role; an event missing from this map is denied.
 */
export const SOCKET_PERMISSIONS: Readonly<Record<string, Permission | null>> = Object.freeze({
    // Monitoring reads
    getMonitorList: "monitoring.read",
    getMonitor: "monitoring.read",
    getHeartbeatHistory: "monitoring.read",
    getMonitorBeats: "monitoring.read",
    getMonitorChartData: "monitoring.read",
    monitorImportantHeartbeatListCount: "monitoring.read",
    monitorImportantHeartbeatListPaged: "monitoring.read",
    getTags: "monitoring.read",
    getMaintenance: "monitoring.read",
    getMaintenanceList: "monitoring.read",
    getMonitorMaintenance: "monitoring.read",
    getMaintenanceStatusPage: "monitoring.read",
    getStatusPage: "monitoring.read",
    getIncidentHistory: "monitoring.read",
    getMonitorImportTemplates: "monitoring.read",
    checkDomain: "monitoring.read",
    getGameList: "monitoring.read",
    getPushExample: "monitoring.read",
    getWebpushVapidPublicKey: "monitoring.read",
    getPM2ProcessList: "monitoring.write",
    dashboardRendered: null,
    disconnect: null,

    // Monitoring writes
    add: "monitoring.write",
    editMonitor: "monitoring.write",
    pauseMonitor: "monitoring.write",
    resumeMonitor: "monitoring.write",
    deleteMonitor: "monitoring.write",
    addTag: "monitoring.write",
    editTag: "monitoring.write",
    deleteTag: "monitoring.write",
    addMonitorTag: "monitoring.write",
    editMonitorTag: "monitoring.write",
    deleteMonitorTag: "monitoring.write",
    addMaintenance: "monitoring.write",
    editMaintenance: "monitoring.write",
    addMonitorMaintenance: "monitoring.write",
    addMaintenanceStatusPage: "monitoring.write",
    deleteMaintenance: "monitoring.write",
    pauseMaintenance: "monitoring.write",
    resumeMaintenance: "monitoring.write",
    importMonitors: "monitoring.write",
    addStatusPage: "monitoring.write",
    deleteStatusPage: "monitoring.write",
    saveStatusPage: "monitoring.write",
    postIncident: "monitoring.write",
    editIncident: "monitoring.write",
    deleteIncident: "monitoring.write",
    resolveIncident: "monitoring.write",
    unpinIncident: "monitoring.write",

    // Notifications
    addNotification: "notifications.write",
    deleteNotification: "notifications.write",
    testNotification: "notifications.write",
    checkApprise: "notifications.write",

    // Administration
    getSettings: "settings.manage",
    setSettings: "settings.manage",
    initServerTimezone: "settings.manage",
    getAPIKeyList: "apiKeys.manage",
    addAPIKey: "apiKeys.manage",
    deleteAPIKey: "apiKeys.manage",
    getDatabaseSize: "system.manage",
    shrinkDatabase: "system.manage",
    testChrome: "system.manage",
    clearEvents: "system.manage",
    clearHeartbeats: "system.manage",
    clearStatistics: "system.manage",
    disconnectOtherSocketClients: null,
    addProxy: "system.manage",
    deleteProxy: "system.manage",
    addDockerHost: "system.manage",
    deleteDockerHost: "system.manage",
    testDockerHost: "system.manage",
    addRemoteBrowser: "system.manage",
    deleteRemoteBrowser: "system.manage",
    testRemoteBrowser: "system.manage",
    cloudflared_join: "system.manage",
    cloudflared_leave: "system.manage",
    cloudflared_start: "system.manage",
    cloudflared_stop: "system.manage",
    cloudflared_removeToken: "system.manage",
    uploadBackup: "backup.manage",
});

/**
 * Whether a socket event is allowed for a role.
 * Unauthenticated sockets are left to the existing login check in each handler.
 * @param role Current role
 * @param event Socket event name
 * @returns True when the event may run
 */
export function isSocketEventAllowed(role: Role | null, event: string): boolean {
    if (event === "needSetup") {
        return true;
    }

    if (!Object.prototype.hasOwnProperty.call(SOCKET_PERMISSIONS, event)) {
        return false;
    }

    const permission = SOCKET_PERMISSIONS[event];

    // A null permission means "any authenticated role", not "even a user
    // with no valid role". Unknown/missing roles have zero capabilities.
    return permission === null ? normalizeRole(role) !== null : can(role, permission);
}

/**
 * Read the current role from the database so a changed role takes effect
 * without waiting for the socket to reconnect.
 * @param userId Better Auth user id
 * @returns The current role or null
 */
export async function getStoredRole(userId: string | undefined | null): Promise<Role | null> {
    if (!userId) {
        return null;
    }

    const row = await R.knex("better_auth_user").where({ id: userId }).first("role");

    return normalizeRole(row?.role);
}

/**
 * Current role of an authenticated socket. Disable Auth remains administrator
 * access, because it bypasses authentication entirely.
 * @param socket Authenticated socket
 * @returns Current role or null
 */
export async function getSocketRole(socket: AuthSocket): Promise<Role | null> {
    if (socket.authDisabled) {
        // Disable Auth is root-equivalent only while the setting is still on.
        // Once authentication is re-enabled, this socket must not keep its
        // connection-time synthetic administrator role.
        return (await Settings.get("disableAuth")) ? "admin" : null;
    }

    return getStoredRole(socket.userID);
}

/**
 * Reply to a denied socket event. Commands use an acknowledgement callback;
 * events without one receive a `permissionDenied` notification.
 * @param socket Socket
 * @param event Event name
 * @param args Event arguments
 * @param role Current role
 * @returns void
 */
export function denySocketEvent(socket: AuthSocket, event: string, args: unknown[], role: Role | null): void {
    const response = {
        ok: false,
        code: "FORBIDDEN",
        msg: "You do not have permission to perform this action.",
    };
    const callback = args[args.length - 1];

    if (typeof callback === "function") {
        callback(response);
        return;
    }

    socket.emit("permissionDenied", {
        event,
        role,
        ...response,
    });
}

/**
 * Install the role check for every incoming socket event on this connection.
 * The check runs before any handler and refreshes the role from the database.
 * @param socket Connected socket
 * @returns void
 */
export function installSocketAuthorization(socket: AuthSocket): void {
    socket.use((packet, next) => {
        const [event, ...args] = packet;

        if (!socket.session) {
            next();
            return;
        }

        getSocketRole(socket)
            .then((role) => {
                socket.role = role ?? undefined;

                if (isSocketEventAllowed(role, event)) {
                    next();
                    return;
                }

                log.warn("auth", `Denied socket event "${event}" for user ${socket.userID} (role: ${role ?? "none"})`);
                denySocketEvent(socket, event, args, role);
            })
            .catch((error) => {
                log.error("auth", `Failed to authorize socket event "${event}": ${error.message}`);
                denySocketEvent(socket, event, args, null);
            });
    });
}

/**
 * Fields exposed to a viewer for a notification channel. Credentials and
 * provider configuration never leave the server for a read-only role.
 * @param notification Exported notification row
 * @returns A redacted notification
 */
export function redactNotification(notification: Record<string, unknown>): Record<string, unknown> {
    let type: string | null = null;

    try {
        const config = JSON.parse(String(notification.config ?? "{}"));
        if (typeof config?.type === "string") {
            type = config.type;
        }
    } catch (error) {
        // Type is optional display metadata; never expose the unparsable config.
    }

    return {
        id: notification.id,
        name: notification.name,
        type,
        active: Boolean(notification.active),
        isDefault: Boolean(notification.isDefault),
        redacted: true,
        config: "{}",
    };
}

/**
 * Remove credentials from a stored URL for a caller who may only read.
 * @param value URL-like monitor field
 * @returns URL without username/password, or the original value when it does not parse
 */
export function redactUrlCredentials(value: unknown): unknown {
    if (typeof value !== "string") {
        return value;
    }

    try {
        const url = new URL(value);
        url.username = "";
        url.password = "";
        // Query strings and fragments often carry API tokens or signed URLs.
        // A viewer gets the target the monitor checks without those secrets.
        url.search = "";
        url.hash = "";
        return url.toString();
    } catch (error) {
        // Non-standard monitor targets (hostnames, SQL connection strings, etc.)
        // are left untouched; credentials in those fields are already covered
        // by the monitor's sensitive-field projection.
    }

    return value;
}

/**
 * Redact every URL-bearing string field in a monitor projection for a viewer.
 * @param monitor Mutable monitor JSON
 * @returns The same monitor object
 */
export function redactMonitorUrlsForViewer(monitor: Record<string, any>): void {
    for (const [key, value] of Object.entries(monitor)) {
        if (typeof value === "string" && /url$/i.test(key)) {
            monitor[key] = redactUrlCredentials(value);
        }
    }
}
