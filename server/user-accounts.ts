import { R } from "redbean-node";
import { auth, genInternalEmail } from "./better-auth";
import { normalizeRole, type Role } from "../src/permissions-model";

export interface CreatedUser {
    id: string;
    username?: string | null;
    role?: string | null;
}

/**
 * Create an account through Better Auth's admin API so password hashing,
 * validation, hooks and account rows stay consistent with normal setup.
 * @param username Login name
 * @param password Plain-text password; never logged by this helper
 * @param role Application role
 * @returns The created Better Auth user
 */
export async function createUserAccount(username: string, password: string, role: Role): Promise<CreatedUser> {
    const normalizedRole = normalizeRole(role);

    if (normalizedRole === null) {
        throw new Error("Invalid user role.");
    }

    const cleanUsername = String(username ?? "").trim();

    if (!cleanUsername) {
        throw new Error("Username is required.");
    }

    const result = await auth().api.createUser({
        body: {
            name: cleanUsername,
            email: genInternalEmail(),
            password,
            role: normalizedRole,
            data: {
                username: cleanUsername,
            },
        },
    });

    return result.user;
}

/**
 * Best-effort removal of accounts created by a bootstrap attempt that failed
 * before it completed. Foreign-key rows are removed in dependency order.
 * @param userIds Created Better Auth user ids
 * @returns Resolves after attempting every delete
 */
export async function removeUserAccounts(userIds: string[]): Promise<void> {
    if (userIds.length === 0) {
        return;
    }

    for (const [table, column] of [
        ["better_auth_account", "userId"],
        ["better_auth_session", "userId"],
        ["better_auth_twofactor", "userId"],
        ["better_auth_apikey", "referenceId"],
    ]) {
        if (await R.knex.schema.hasTable(table)) {
            await R.knex(table).whereIn(column, userIds).del();
        }
    }

    await R.knex("better_auth_user").whereIn("id", userIds).del();
}
