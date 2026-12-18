const { R } = require("redbean-node");

/**
 * Quote a table or column identifier for the active Knex dialect.
 *
 * MySQL uses backticks; SQLite and PostgreSQL accept double quotes. Raw SQL
 * that touches reserved identifiers (for example `group`, `default` or
 * `user`) must go through this helper so it works on every supported
 * database.
 * @param {string} identifier Table or column name
 * @returns {string} Quoted identifier
 */
function quoteIdentifier(identifier) {
    const name = String(identifier);
    if (R.knex.client.dialect === "mysql") {
        return "`" + name.replace(/`/g, "``") + "`";
    }
    return '"' + name.replace(/"/g, '""') + '"';
}

module.exports = {
    quoteIdentifier,
};
