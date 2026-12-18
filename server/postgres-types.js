const pg = require("pg");

const PG_BOOL_OID = 16;
const PG_INT8_OID = 20;
const PG_DATE_OID = 1082;
const PG_TIMESTAMP_OID = 1114;
const PG_TIMESTAMPTZ_OID = 1184;

/**
 * Convert a PostgreSQL boolean text value to the 0/1 shape the rest of the
 * application already uses for SQLite and MariaDB.
 * @param {string} value Raw PostgreSQL boolean text
 * @returns {number} 1 for true, 0 for false
 */
function parseBoolean(value) {
    return value === "t" ? 1 : 0;
}

/**
 * Keep date-like values as strings and, for timestamps with a time zone,
 * return the UTC wall-clock value without the offset suffix. The main app
 * pool connects with timezone=UTC, so the offset is always +00.
 * @param {string} value Raw PostgreSQL date/time text
 * @returns {string} Date/time string in the format the app already expects
 */
function parseDateLike(value) {
    return value.replace(/([+-]\d{2})(?::\d{2})?$/, "");
}

/**
 * Type parsers for the main application pool.
 *
 * Better Auth uses its own pool with the default parsers because it expects
 * native booleans and dates. The rest of UptimeX was written against SQLite
 * and MariaDB, where booleans arrive as 0/1 and DATETIME values arrive as
 * strings. Normalising in the adapter keeps the existing models and socket
 * payloads unchanged.
 * @returns {{ getTypeParser: (oid: number, format: string) => Function }} pg type parser map
 */
function createPostgresTypeParsers() {
    return {
        getTypeParser(oid, format) {
            switch (oid) {
                case PG_BOOL_OID:
                    return parseBoolean;
                case PG_INT8_OID:
                    return (value) => Number(value);
                case PG_DATE_OID:
                case PG_TIMESTAMP_OID:
                case PG_TIMESTAMPTZ_OID:
                    return parseDateLike;
                default:
                    return pg.types.getTypeParser(oid, format);
            }
        },
    };
}

module.exports = {
    createPostgresTypeParsers,
};
