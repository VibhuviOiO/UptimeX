/*
 * Roles were introduced after Better Auth accounts. Every account that existed
 * before roles had full administrator access, so keep that access once the
 * application starts enforcing role capabilities. Accounts created from now on
 * must choose a role explicitly; missing and unknown roles fail closed.
 *
 * The down migration is intentionally empty: the previous state (null) cannot
 * be distinguished from a deliberately unset role after creation.
 */
exports.up = async function (knex) {
    if (await knex.schema.hasColumn("better_auth_user", "role")) {
        // Null means the account predates the role column. Empty/unknown values
        // stay invalid and grant nothing.
        await knex("better_auth_user").whereNull("role").update({ role: "admin" });
    }
};

exports.down = async function () {};
