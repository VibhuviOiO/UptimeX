/**
 * Application roles and the capabilities they grant.
 *
 * Each role has an explicit capability set. The sets happen to be nested, but
 * permissions are checked by membership, never by comparing role names.
 * The server enforces every capability; the UI only uses this model to hide
 * controls. Unknown or missing roles fail closed.
 */

export const ROLES = ["viewer", "editor", "admin"] as const;

export type Role = (typeof ROLES)[number];

export const CAPABILITIES = [
    "monitoring.read",
    "monitoring.write",
    "notifications.read",
    "notifications.write",
    "users.manage",
    "apiKeys.manage",
    "settings.manage",
    "authentication.manage",
    "backup.manage",
    "system.manage",
] as const;

export type Permission = (typeof CAPABILITIES)[number];

const VIEWER_PERMISSIONS: readonly Permission[] = Object.freeze(["monitoring.read", "notifications.read"]);
const EDITOR_PERMISSIONS: readonly Permission[] = Object.freeze([
    ...VIEWER_PERMISSIONS,
    "monitoring.write",
    "notifications.write",
]);
const ADMIN_PERMISSIONS: readonly Permission[] = Object.freeze([...CAPABILITIES]);

export const ROLE_PERMISSIONS: Readonly<Record<Role, readonly Permission[]>> = Object.freeze({
    viewer: VIEWER_PERMISSIONS,
    editor: EDITOR_PERMISSIONS,
    admin: ADMIN_PERMISSIONS,
});

/**
 * Normalize a stored role. Only an exact configured name is accepted: role
 * lists, different casing, whitespace and unknown values fail closed.
 * @param value Raw value from a session, YAML file or database row
 * @returns The known role, or null for anything else
 */
export function normalizeRole(value: unknown): Role | null {
    if (typeof value !== "string") {
        return null;
    }

    return (ROLES as readonly string[]).includes(value) ? (value as Role) : null;
}

/**
 * Whether a role grants a capability.
 * @param role Raw role value
 * @param permission Capability to check
 * @returns True when the role grants the capability
 */
export function can(role: unknown, permission: Permission): boolean {
    const normalized = normalizeRole(role);

    if (normalized === null) {
        return false;
    }

    return ROLE_PERMISSIONS[normalized].includes(permission);
}

/**
 * Whether a role may administer the application.
 * @param role Raw role value
 * @returns True for admins only
 */
export function isAdminRole(role: unknown): boolean {
    return normalizeRole(role) === "admin";
}

/**
 * Whether a role may change monitoring configuration.
 * @param role Raw role value
 * @returns True for editors and admins
 */
export function canEditMonitoring(role: unknown): boolean {
    return can(role, "monitoring.write");
}
