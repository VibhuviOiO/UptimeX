const fs = require("fs");
const { env } = require("./env");
const fsAsync = fs.promises;
const { R } = require("redbean-node");
const { log, sleep, isDevEnv } = require("../src/util");
const knex = require("knex");
const path = require("path");
const { EmbeddedMariaDB } = require("./embedded-mariadb");
const mysql = require("mysql2/promise");
const { Pool: PgPool } = require("pg");
const BetterSqlite3Database = require("better-sqlite3");
const UptimeXColumnCompiler = require("./utils/knex/lib/dialects/mysql2/schema/mysql2-columncompiler");
const SqlString = require("sqlstring");
const { auth } = require("./better-auth");
const { createPostgresTypeParsers } = require("./postgres-types");
const { patchRedbeanForPostgres: installPostgresRedbeanShims } = require("./redbean-postgres");

/**
 * Database & App Data Folder
 */
class Database {
    /**
     * Data Dir (Default: ./data)
     * @type {string}
     */
    static dataDir;

    /**
     * User Upload Dir (Default: ./data/upload)
     * @type {string}
     */
    static uploadDir;

    /**
     * Chrome Screenshot Dir (Default: ./data/screenshots)
     * @type {string}
     */
    static screenshotDir;

    /**
     * SQLite file path (Default: ./data/uptimex.db)
     * @type {string}
     */
    static sqlitePath;

    /**
     * For storing Docker TLS certs (Default: ./data/docker-tls)
     * @type {string}
     */
    static dockerTLSDir;

    /**
     * @type {BetterSqlite3Database.Database}
     */
    static authSQLite = null;

    /**
     * @type {import("mysql2/promise").Pool}
     */
    static authMariaDB = null;

    /**
     * @type {import("pg").Pool}
     */
    static authPostgres = null;

    static noReject = true;

    /**
     * @type {Record<string, string>}
     */
    static dbConfig = {};

    static knexMigrationsPath = "./db/knex_migrations";

    /**
     * Initialize the data directory
     * @param {object} args Arguments to initialize DB with
     * @returns {void}
     */
    static initDataDir(args) {
        // Data Directory (must be end with "/")
        Database.dataDir = process.env.DATA_DIR || args["data-dir"] || Database.getDevDataDir() || "./data/";

        Database.sqlitePath = path.join(Database.dataDir, "uptimex.db");
        if (!fs.existsSync(Database.dataDir)) {
            fs.mkdirSync(Database.dataDir, { recursive: true });
        }

        Database.uploadDir = path.join(Database.dataDir, "upload/");

        if (!fs.existsSync(Database.uploadDir)) {
            fs.mkdirSync(Database.uploadDir, { recursive: true });
        }

        // Create screenshot dir
        Database.screenshotDir = path.join(Database.dataDir, "screenshots/");
        if (!fs.existsSync(Database.screenshotDir)) {
            fs.mkdirSync(Database.screenshotDir, { recursive: true });
        }

        Database.dockerTLSDir = process.env.DOCKER_TLS_DIR_PATH || path.join(Database.dataDir, "docker-tls/");
        if (!fs.existsSync(Database.dockerTLSDir)) {
            fs.mkdirSync(Database.dockerTLSDir, { recursive: true });
        }

        log.info("server", `Data Dir: ${Database.dataDir}`);
    }

    /**
     * Development + non-master branch + no custom only
     * To avoid database migration issue during different pull request testing.
     * Path: ./data/dev-data/<git branch name>/
     * @returns {string} The dev data dir, empty string if not in dev mode or in master branch
     */
    static getDevDataDir() {
        if (isDevEnv()) {
            const gitBranch = this.getCurrentGitBranch();

            // HEAD means detached head. Don't handle this case, becasuse it is not common.
            if (gitBranch !== "" && gitBranch !== "master" && gitBranch !== "HEAD") {
                log.info("server", `Using development data directory for branch ${gitBranch}`);
                return path.join("./data/dev-data/", gitBranch, "/");
            } else {
                log.debug("server", "Do not use development data directory because it is master branch");
            }
        }
        return "";
    }

    /**
     * Get the current git branch name
     * @returns {string} The current git branch name, or empty string if it cannot be determined
     */
    static getCurrentGitBranch() {
        try {
            const { execSync } = require("child_process");
            // Reference: https://stackoverflow.com/questions/6245570/how-do-i-get-the-current-branch-name-in-git
            return execSync("git rev-parse --abbrev-ref HEAD").toString().trim();
        } catch (e) {
            return "";
        }
    }

    /**
     * Read the database config
     * @throws {Error} If the config is invalid
     * @typedef {string|undefined} envString
     * @returns {{type: "sqlite"} | {type:envString, hostname:envString, port:envString, database:envString, username:envString, password:envString, socketPath:envString}} Database config
     */
    static readDBConfig() {
        let dbConfig;

        let dbConfigString = fs.readFileSync(path.join(Database.dataDir, "db-config.json")).toString("utf-8");
        dbConfig = JSON.parse(dbConfigString);

        if (typeof dbConfig !== "object") {
            throw new Error("Invalid db-config.json, it must be an object");
        }

        if (typeof dbConfig.type !== "string") {
            throw new Error("Invalid db-config.json, type must be a string");
        }
        return dbConfig;
    }

    /**
     * @typedef {string|undefined} envString
     * @param {Record<string, string>} dbConfig the database configuration that should be written
     * @returns {void}
     */
    static writeDBConfig(dbConfig) {
        fs.writeFileSync(path.join(Database.dataDir, "db-config.json"), JSON.stringify(dbConfig, null, 4));
    }

    /**
     * Connect to the database
     * @param {boolean} testMode Should the connection be started in test mode?
     * @param {boolean} autoloadModels Should models be automatically loaded?
     * @param {boolean} noLog Should logs not be output?
     * @returns {Promise<void>}
     */
    static async connect(testMode = false, autoloadModels = true, noLog = false) {
        // Patch "mysql2" knex client
        // Workaround: Tried extending the ColumnCompiler class, but it didn't work for unknown reasons, so I override the function via prototype
        const { getDialectByNameOrAlias } = require("knex/lib/dialects");
        const mysql2 = getDialectByNameOrAlias("mysql2");
        mysql2.prototype.columnCompiler = function () {
            return new UptimeXColumnCompiler(this, ...arguments);
        };

        const acquireConnectionTimeout = 120 * 1000;
        let dbConfig;
        try {
            dbConfig = this.readDBConfig();
            Database.dbConfig = dbConfig;
        } catch (err) {
            log.warn("db", err.message);
            dbConfig = {
                type: "sqlite",
            };
        }

        let config = {};

        let parsedMaxPoolConnections = parseInt(env("DB_POOL_MAX_CONNECTIONS"));

        if (!env("DB_POOL_MAX_CONNECTIONS")) {
            parsedMaxPoolConnections = 10;
        } else if (Number.isNaN(parsedMaxPoolConnections)) {
            log.warn(
                "db",
                "Max database connections defaulted to 10 because UPTIMEX_DB_POOL_MAX_CONNECTIONS was invalid."
            );
            parsedMaxPoolConnections = 10;
        } else if (parsedMaxPoolConnections < 1) {
            log.warn(
                "db",
                "Max database connections defaulted to 10 because UPTIMEX_DB_POOL_MAX_CONNECTIONS was less than 1."
            );
            parsedMaxPoolConnections = 10;
        } else if (parsedMaxPoolConnections > 100) {
            log.warn(
                "db",
                "Max database connections capped to 100 because Mysql/Mariadb connections are heavy. consider using a proxy like ProxySQL or MaxScale."
            );
            parsedMaxPoolConnections = 100;
        }

        let mariadbPoolConfig = {
            min: 0,
            max: parsedMaxPoolConnections,
            idleTimeoutMillis: 30000,
            afterCreate(conn, done) {
                // Set to utf8mb4 for MariaDB
                conn.query("SET CHARACTER SET utf8mb4;", (err) => done(err, conn));
            },
        };

        log.info("db", `Database Type: ${dbConfig.type}`);

        if (dbConfig.type === "sqlite") {
            // SQLite is actually multiple connections for WAL mode, so we can set it to a higher number.
            // See: https://github.com/knex/knex/issues/3176#issuecomment-3389054899
            let poolConfig = {
                min: 0,
                max: 20,
            };

            // Default is still single connection.
            // Multiple connection could run into "SQLITE_BUSY: database is locked" error.
            if (env("SQLITE_SINGLE_CONNECTION") !== "false") {
                log.info("db", "Using single connection for SQLite");
                poolConfig = {
                    min: 1,
                    max: 1,
                };
            }

            config = {
                client: "better-sqlite3",
                connection: {
                    filename: Database.sqlitePath,
                    acquireConnectionTimeout: acquireConnectionTimeout,
                },
                useNullAsDefault: true,
                pool: {
                    ...poolConfig,
                    acquireTimeoutMillis: acquireConnectionTimeout,
                    afterCreate: (rawConn, done) => {
                        try {
                            this.initSQLite(rawConn, testMode);
                            done(undefined, rawConn);
                        } catch (err) {
                            done(err, rawConn);
                        }
                    },
                },
            };
        } else if (dbConfig.type === "mariadb") {
            const connection = await mysql.createConnection({
                host: dbConfig.hostname,
                port: dbConfig.port,
                user: dbConfig.username,
                password: dbConfig.password,
                socketPath: dbConfig.socketPath,
                ...Database.getMariaDBSSLConfig(dbConfig),
            });

            // Set to true, so for example "uptimex.test", becomes `uptimex.test`, not `uptimex`.`test`
            // Doc: https://github.com/mysqljs/sqlstring?tab=readme-ov-file#escaping-query-identifiers
            const escapedDBName = SqlString.escapeId(dbConfig.dbName, true);

            // Only create the database if it is missing, as users on shared hosting may not be allowed to run CREATE DATABASE
            try {
                await connection.query("USE " + escapedDBName);
            } catch (e) {
                if (e.code !== "ER_BAD_DB_ERROR") {
                    throw e;
                }
                await connection.execute("CREATE DATABASE IF NOT EXISTS " + escapedDBName + " CHARACTER SET utf8mb4");
            } finally {
                connection.end();
            }

            config = {
                client: "mysql2",
                connection: {
                    host: dbConfig.hostname,
                    port: dbConfig.port,
                    user: dbConfig.username,
                    password: dbConfig.password,
                    database: dbConfig.dbName,
                    socketPath: dbConfig.socketPath,
                    timezone: "Z",
                    typeCast: function (field, next) {
                        if (field.type === "DATETIME") {
                            // Do not perform timezone conversion
                            return field.string();
                        }
                        return next();
                    },
                    ...Database.getMariaDBSSLConfig(dbConfig),
                },
                pool: mariadbPoolConfig,
            };
        } else if (dbConfig.type === "embedded-mariadb") {
            let embeddedMariaDB = EmbeddedMariaDB.getInstance();
            await embeddedMariaDB.start();
            log.info("mariadb", "Embedded MariaDB started");
            config = {
                client: "mysql2",
                connection: {
                    socketPath: embeddedMariaDB.socketPath,
                    user: embeddedMariaDB.username,
                    database: "uptimex",
                    timezone: "Z",
                    typeCast: function (field, next) {
                        if (field.type === "DATETIME") {
                            // Do not perform timezone conversion
                            return field.string();
                        }
                        return next();
                    },
                },
                pool: mariadbPoolConfig,
            };
        } else if (dbConfig.type === "postgres") {
            config = {
                client: "pg",
                connection: {
                    host: dbConfig.hostname,
                    port: Number(dbConfig.port),
                    user: dbConfig.username,
                    password: dbConfig.password,
                    database: dbConfig.dbName,
                    options: "-c timezone=UTC",
                    ...Database.getMariaDBSSLConfig(dbConfig),
                    types: createPostgresTypeParsers(),
                },
                pool: {
                    min: 0,
                    max: parsedMaxPoolConnections,
                    idleTimeoutMillis: 30000,
                    acquireTimeoutMillis: acquireConnectionTimeout,
                },
            };
        } else {
            throw new Error("Unknown Database type: " + dbConfig.type);
        }

        const knexInstance = knex(config);

        R.setup(knexInstance);
        this.patchRedbeanForPostgres();

        if (process.env.SQL_LOG === "1") {
            R.debug(true);
        }

        // Auto map the model to a bean object
        R.freeze(true);

        if (autoloadModels) {
            await R.autoloadModels("./server/model");
        }

        if (dbConfig.type === "sqlite") {
            if (!noLog) {
                log.debug("db", "SQLite config:");
                log.debug("db", await R.getAll("PRAGMA journal_mode"));
                log.debug("db", await R.getAll("PRAGMA cache_size"));
                log.debug("db", "SQLite Version: " + (await R.getCell("SELECT sqlite_version()")));
            }
        }

        await this.initBaseTables();
    }

    /**
     * Initialize SQLite for each connection
     * @param {import("better-sqlite3").Database} rawConn The raw better-sqlite3 Database object
     * @param {boolean} testMode Should the connection be started in test mode?
     * @returns {void}
     */
    static initSQLite(rawConn, testMode) {
        if (testMode) {
            // Change to MEMORY
            rawConn.exec("PRAGMA journal_mode = MEMORY");
        } else {
            // Change to WAL
            rawConn.exec("PRAGMA journal_mode = WAL");
        }

        rawConn.exec("PRAGMA foreign_keys = ON");
        rawConn.exec("PRAGMA cache_size = -12000");
        rawConn.exec("PRAGMA auto_vacuum = INCREMENTAL");

        // Avoid error "SQLITE_BUSY: database is locked" by allowing SQLITE to wait up to 5 seconds to do a write
        rawConn.exec("PRAGMA busy_timeout = 5000");

        // This ensures that an operating system crash or power failure will not corrupt the database.
        // FULL synchronous is very safe, but it is also slower.
        // Read more: https://sqlite.org/pragma.html#pragma_synchronous
        rawConn.exec("PRAGMA synchronous = NORMAL");
    }

    /**
     * Install the PostgreSQL compatibility shims for redbean-node. The
     * implementation lives in redbean-postgres.js so the adapter's quirks stay
     * out of the main database class.
     * @returns {void}
     */
    static patchRedbeanForPostgres() {
        installPostgresRedbeanShims(R);
    }

    /**
     * Create the base tables when the database is empty. The remaining schema is
     * applied by the Knex migrations.
     * @returns {Promise<void>}
     */
    static async initBaseTables() {
        log.debug("db", "Checking if database tables exist...");

        let hasTable = await R.hasTable("docker_host");
        if (!hasTable) {
            const { createTables } = require("../db/knex_init_db");
            await createTables();
        } else {
            log.debug("db", "Database tables already exist");
        }
    }

    /**
     * Patch the database
     * @returns {Promise<void>}
     */
    static async patch() {
        // Using knex migrations
        // https://knexjs.org/guide/migrations.html
        // https://gist.github.com/NigelEarle/70db130cc040cc2868555b29a0278261
        try {
            // Disable foreign key check for SQLite
            // Known issue of knex: https://github.com/drizzle-team/drizzle-orm/issues/1813
            if (Database.dbConfig.type === "sqlite") {
                await R.exec("PRAGMA foreign_keys = OFF");
            }

            await R.knex.migrate.latest({
                directory: Database.knexMigrationsPath,
            });

            // Enable foreign key check for SQLite
            if (Database.dbConfig.type === "sqlite") {
                await R.exec("PRAGMA foreign_keys = ON");
            }

        } catch (e) {
            // Allow missing patch files for downgrade or testing pr.
            if (e.message.includes("the following files are missing:")) {
                log.warn("db", e.message);
                log.warn("db", "Database migration failed, you may be downgrading UptimeX.");
            } else {
                log.error("db", "Database migration failed");
                throw e;
            }
        }

        // Init better-auth only after the migrations, so its schema check sees the migrated tables
        auth(true);
    }

    /**
     * Get the mysql2 SSL options for an external MariaDB/MySQL connection
     * @param {object} dbConfig The database configuration
     * @returns {object} `{ ssl }` when SSL is enabled, otherwise an empty object
     */
    static getMariaDBSSLConfig(dbConfig) {
        if (!dbConfig.ssl) {
            return {};
        }
        return {
            ssl: {
                rejectUnauthorized: true,
                ...(dbConfig.ca && dbConfig.ca.trim() !== "" ? { ca: [dbConfig.ca] } : {}),
            },
        };
    }

    /**
     * Create a database connection for better-auth, because better-auth doesn't use knex, so it needs a separate connection.
     * @param {object} dbConfig The database configuration
     * @returns {Pool|BetterSqlite3Database.Database} The database connection
     */
    static createAuthDatabase(dbConfig) {
        let database;
        if (dbConfig.type === "mariadb") {
            database = mysql.createPool({
                host: dbConfig.hostname,
                port: Number(dbConfig.port),
                database: dbConfig.dbName,
                user: dbConfig.username,
                password: dbConfig.password,
                timezone: "Z",
                ...(dbConfig.socketPath ? { socketPath: dbConfig.socketPath } : {}),
                ...Database.getMariaDBSSLConfig(dbConfig),
            });
            Database.authMariaDB = database;
        } else if (dbConfig.type === "postgres") {
            database = new PgPool({
                host: dbConfig.hostname,
                port: Number(dbConfig.port),
                database: dbConfig.dbName,
                user: dbConfig.username,
                password: dbConfig.password,
                options: "-c timezone=UTC",
                ...Database.getMariaDBSSLConfig(dbConfig),
            });
            Database.authPostgres = database;
        } else if (dbConfig.type === "embedded-mariadb") {
            let embeddedMariaDB = EmbeddedMariaDB.getInstance();
            database = mysql.createPool({
                socketPath: embeddedMariaDB.socketPath,
                user: embeddedMariaDB.username,
                database: "uptimex",
                timezone: "Z",
            });
            Database.authMariaDB = database;
        } else {
            database = new BetterSqlite3Database(Database.sqlitePath);
            Database.initSQLite(database, false);
            Database.authSQLite = database;
        }
        return database;
    }

    /**
     * Close Database
     * Warning: It is used for shutdown the application. After closed database, it cannot be connected again! Because Better-auth would not reconnect the database.
     * Special handle, because tarn.js throw a promise reject that cannot be caught
     * @returns {Promise<void>}
     */
    static async close() {
        const listener = (reason, p) => {
            Database.noReject = false;
        };
        process.addListener("unhandledRejection", listener);

        log.info("db", "Closing the database");

        // Flush WAL to main database
        if (Database.dbConfig.type === "sqlite") {
            await R.exec("PRAGMA wal_checkpoint(TRUNCATE)");
        }

        while (true) {
            Database.noReject = true;

            await R.close();

            // Also close auth db
            if (Database.authMariaDB) {
                await Database.authMariaDB.end();
                Database.authMariaDB = null;
            }
            if (Database.authSQLite) {
                Database.authSQLite.close();
                Database.authSQLite = null;
            }
            if (Database.authPostgres) {
                await Database.authPostgres.end();
                Database.authPostgres = null;
            }

            await sleep(2000);

            if (Database.noReject) {
                break;
            } else {
                log.info("db", "Waiting to close the database");
            }
        }
        log.info("db", "Database closed");

        // Stop Embedded MariaDB if this process started it, so CLI tools can exit
        if (Database.dbConfig.type === "embedded-mariadb" && EmbeddedMariaDB.hasInstance()) {
            await EmbeddedMariaDB.getInstance().stop();
        }

        process.removeListener("unhandledRejection", listener);
    }

    /**
     * Get the size of the database (SQLite only)
     * @returns {Promise<number>} Size of database
     */
    static async getSize() {
        if (Database.dbConfig.type === "sqlite") {
            log.debug("db", "Database.getSize()");
            let stats = await fsAsync.stat(Database.sqlitePath);
            log.debug("db", stats);
            return stats.size;
        }
        return 0;
    }

    /**
     * Shrink the database
     * @returns {Promise<void>}
     */
    static async shrink() {
        if (Database.dbConfig.type === "sqlite") {
            await R.exec("VACUUM");
        }
    }

    /**
     * @returns {string} Get the SQL for the current time plus a number of hours
     */
    static sqlHourOffset() {
        if (Database.dbConfig.type === "sqlite") {
            return "DATETIME('now', ? || ' hours')";
        } else if (Database.dbConfig.type === "postgres") {
            return "CURRENT_TIMESTAMP + (?::int * INTERVAL '1 hour')";
        } else {
            return "DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR)";
        }
    }

    /**
     * Remove all non-important heartbeats from heartbeat table, keep last 24-hour or {KEEP_LAST_ROWS} rows for each monitor
     * @param {boolean} detailedLog Log detailed information
     * @returns {Promise<void>}
     */
    static async clearHeartbeatData(detailedLog = false) {
        let monitors = await R.getAll("SELECT id FROM monitor");
        const sqlHourOffset = Database.sqlHourOffset();

        for (let monitor of monitors) {
            if (detailedLog) {
                log.info("db", "Deleting non-important heartbeats for monitor " + monitor.id);
            }
            await R.exec(
                `
                DELETE FROM heartbeat
                WHERE monitor_id = ?
                AND important = false
                AND time < ${sqlHourOffset}
                AND id NOT IN (
                    SELECT id FROM ( -- written this way for Maria's support
                        SELECT id
                        FROM heartbeat
                        WHERE monitor_id = ?
                        ORDER BY time DESC
                        LIMIT ?
                    )  AS limited_ids
                )
            `,
                [monitor.id, -24, monitor.id, 100]
            );
        }
    }
}

module.exports = Database;
