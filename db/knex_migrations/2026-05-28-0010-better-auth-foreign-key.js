const tables = [
    {
        name: "docker_host",
        onDelete: "SET NULL",
    },
    {
        name: "proxy",
        onDelete: "SET NULL",
    },
    {
        name: "monitor",
        onDelete: "SET NULL",
    },
    {
        name: "maintenance",
        onDelete: "SET NULL",
    },
    {
        name: "notification",
        onDelete: "SET NULL",
    },
    {
        name: "api_key",
        onDelete: "CASCADE",
    },
    {
        name: "remote_browser",
        onDelete: "SET NULL",
    },
];

/**
 * Drop the old user_id foreign key. PostgreSQL aborts the whole migration
 * transaction when a DROP CONSTRAINT names a missing constraint, so find the
 * real constraint name first. MySQL/SQLite keep the original best-effort
 * path because their legacy patch SQL sometimes never created the key.
 * @param {import("knex").Knex} knex Knex instance
 * @param {string} tableName Table to alter
 * @returns {Promise<void>}
 */
async function dropUserIDForeignKey(knex, tableName) {
    if (knex.client.dialect === "postgresql") {
        const result = await knex.raw(
            `SELECT c.conname
             FROM pg_constraint c
             JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
             JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
             WHERE n.nspname = current_schema()
               AND t.relname = ?
               AND a.attname = 'user_id'
               AND c.contype = 'f'`,
            [tableName]
        );
        for (const row of result.rows) {
            await knex.raw("ALTER TABLE ?? DROP CONSTRAINT ??", [tableName, row.conname]);
        }
        return;
    }

    try {
        await knex.schema.alterTable(tableName, (t) => {
            t.dropForeign("user_id");
        });
    } catch (error) {
        // MySQL ignores the inline REFERENCES in the legacy patch SQL, so there is no constraint to drop
        console.warn(`Warning: MySQL has no foreign key to drop on ${tableName}.user_id (${error.message})`);
    }
}

exports.up = async function (knex) {
    // MySQL/MariaDB only accept a foreign key between columns with the same collation. better_auth_user.id
    // carries the collation of the server that created it, while these tables may be older, so reuse it.
    let collation = null;
    if (knex.client.dialect === "mysql") {
        const [columns] = await knex.raw(
            "SELECT COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'better_auth_user' AND COLUMN_NAME = 'id'"
        );
        collation = columns[0]?.COLLATION_NAME ?? null;
    }

    for (const table of tables) {
        await dropUserIDForeignKey(knex, table.name);

        await knex.schema.alterTable(table.name, (t) => {
            t.dropColumn("user_id");
        });

        await knex.schema.alterTable(table.name, (t) => {
            const userID = t.string("user_id", 255).nullable();
            if (collation) {
                userID.collate(collation);
            }
        });

        await knex.schema.alterTable(table.name, (t) => {
            t.foreign("user_id")
                .references("id")
                .inTable("better_auth_user")
                .onDelete(table.onDelete)
                .onUpdate("CASCADE");
        });
    }
};

exports.down = async function (knex) {
    for (const table of tables) {
        await knex.schema.alterTable(table.name, (t) => {
            t.dropForeign("user_id");
            t.dropColumn("user_id");
        });

        await knex.schema.alterTable(table.name, (t) => {
            t.integer("user_id").unsigned().nullable();
        });

        await knex.schema.alterTable(table.name, (t) => {
            t.foreign("user_id").references("id").inTable("user").onDelete(table.onDelete).onUpdate("CASCADE");
        });
    }
};
