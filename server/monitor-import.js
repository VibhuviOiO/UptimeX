const crypto = require("node:crypto");
const yaml = require("js-yaml");

const CSV_COLUMNS = [
    "name",
    "type",
    "parent",
    "description",
    "url",
    "hostname",
    "port",
    "interval",
    "retryInterval",
    "maxretries",
    "active",
    "options_json",
];

const DEFAULT_MONITOR = {
    type: "http",
    name: "",
    parent: null,
    description: "",
    url: "",
    hostname: "",
    port: null,
    method: "GET",
    protocol: null,
    location: "world",
    ipFamily: null,
    interval: 60,
    retryInterval: 60,
    resendInterval: 0,
    maxretries: 0,
    retryOnlyOnStatusCodeFailure: false,
    notificationIDList: {},
    ignoreTls: false,
    upsideDown: false,
    expiryNotification: false,
    domainExpiryNotification: true,
    maxredirects: 10,
    accepted_statuscodes: ["200-299"],
    saveResponse: false,
    saveErrorResponse: true,
    responseMaxLength: 1024,
    dns_resolve_type: "A",
    dns_resolve_server: "",
    docker_container: "",
    docker_host: null,
    proxyId: null,
    basic_auth_user: "",
    basic_auth_pass: "",
    bearer_token: "",
    mqttUsername: "",
    mqttPassword: "",
    mqttTopic: "",
    mqttWebsocketPath: "",
    mqttSuccessMessage: "",
    mqttCheckType: "keyword",
    authMethod: null,
    oauth_auth_method: "client_secret_basic",
    httpBodyEncoding: "json",
    kafkaProducerBrokers: [],
    kafkaProducerSaslOptions: { mechanism: "None" },
    cacheBust: false,
    kafkaProducerSsl: false,
    kafkaProducerAllowAutoTopicCreation: false,
    gamedigGivenPortOnly: true,
    gamedigToken: "",
    remote_browser: null,
    screenshot_delay: 0,
    rabbitmqNodes: [],
    rabbitmqUsername: "",
    rabbitmqPassword: "",
    conditions: [],
    sshAuthMethod: "password",
    ntpStratumThreshold: 5,
    ntpTimeOffsetThreshold: 1000,
    ntpRootDispersionThreshold: 500,
    config: {},
    active: true,
};

/**
 * Example monitor payloads covering every monitor type exposed by the editor.
 * They deliberately use minimal fields; users can add any other monitor
 * editor field at the top level.
 */
const MONITOR_TYPE_EXAMPLES = [
    { type: "group", name: "Example Group" },
    { type: "http", name: "Example HTTP", url: "https://example.com" },
    { type: "keyword", name: "Example Keyword", url: "https://example.com", keyword: "Example Domain" },
    { type: "port", name: "Example TCP", hostname: "example.com", port: 443 },
    { type: "ping", name: "Example Ping", hostname: "example.com" },
    {
        type: "dns",
        name: "Example DNS",
        hostname: "example.com",
        dns_resolve_type: "A",
        dns_resolve_server: "1.1.1.1",
    },
    { type: "docker", name: "Example Docker", docker_container: "nginx" },
    { type: "system-service", name: "Example Service", config: { systemServiceName: "nginx" } },
    { type: "pm2", name: "Example PM2", config: { systemServiceName: "my-app" } },
    { type: "real-browser", name: "Example Browser", url: "https://example.com" },
    {
        type: "websocket-upgrade",
        name: "Example WebSocket",
        url: "wss://example.com",
        accepted_statuscodes: ["1000"],
    },
    {
        type: "sftp",
        name: "Example SFTP",
        hostname: "example.com",
        port: 22,
        sshUsername: "demo",
        sshPassword: "change-me",
        sftpPath: "/",
    },
    { type: "push", name: "Example Push" },
    { type: "manual", name: "Example Manual" },
    { type: "globalping", name: "Example Globalping", subtype: "ping", hostname: "example.com" },
    {
        type: "grpc-keyword",
        name: "Example gRPC",
        grpcUrl: "example.com:443",
        keyword: "example",
    },
    { type: "json-query", name: "Example JSON", url: "https://example.com/data.json", jsonPath: "$.status" },
    {
        type: "kafka-producer",
        name: "Example Kafka",
        kafkaProducerBrokers: ["kafka.example.com:9092"],
        kafkaProducerTopic: "uptimex",
        kafkaProducerMessage: "ping",
    },
    { type: "mqtt", name: "Example MQTT", hostname: "example.com", port: 1883, mqttTopic: "uptimex/ping" },
    { type: "ntp", name: "Example NTP", hostname: "time.example.com", port: 123 },
    {
        type: "rabbitmq",
        name: "Example RabbitMQ",
        hostname: "example.com",
        port: 5672,
        rabbitmqNodes: ["example.com:5672"],
    },
    { type: "sip-options", name: "Example SIP", hostname: "example.com", port: 5060 },
    { type: "smtp", name: "Example SMTP", hostname: "example.com", port: 25 },
    {
        type: "snmp",
        name: "Example SNMP",
        hostname: "example.com",
        port: 161,
        snmpOid: "1.3.6.1.2.1.1.3.0",
        snmpVersion: "2c",
    },
    { type: "tailscale-ping", name: "Example Tailscale", hostname: "tailscale-host" },
    {
        type: "sqlserver",
        name: "Example SQL Server",
        databaseConnectionString: "Server=example.com;Database=master;User Id=sa;Password=change-me;",
        databaseQuery: "SELECT 1",
    },
    {
        type: "mongodb",
        name: "Example MongoDB",
        databaseConnectionString: "mongodb://user:pass@example.com:27017/uptimex",
        databaseQuery: '{ "ping": 1 }',
        expectedValue: "ok",
    },
    {
        type: "mysql",
        name: "Example MySQL",
        databaseConnectionString: "mysql://user:pass@example.com:3306/uptimex",
        databaseQuery: "SELECT 1",
    },
    {
        type: "oracledb",
        name: "Example Oracle",
        databaseConnectionString: "oracle://user:pass@example.com:1521/orcl",
        basic_auth_user: "user",
        basic_auth_pass: "change-me",
        databaseQuery: "SELECT 1 FROM DUAL",
    },
    {
        type: "postgres",
        name: "Example PostgreSQL",
        databaseConnectionString: "postgres://user:pass@example.com:5432/uptimex",
        databaseQuery: "SELECT 1",
    },
    {
        type: "radius",
        name: "Example RADIUS",
        hostname: "example.com",
        port: 1812,
        radiusUsername: "user",
        radiusPassword: "change-me",
        radiusSecret: "change-me",
        radiusCalledStationId: "00-11-22-33-44-55",
        radiusCallingStationId: "66-77-88-99-AA-BB",
    },
    {
        type: "redis",
        name: "Example Redis",
        databaseConnectionString: "redis://user:pass@example.com:6379/0",
    },
    { type: "gamedig", name: "Example GameDig", hostname: "example.com", port: 27015, game: "tf2" },
    { type: "steam", name: "Example Steam", hostname: "example.com", port: 27015 },
];

const SUPPORTED_MONITOR_TYPES = new Set(MONITOR_TYPE_EXAMPLES.map((example) => example.type));
const JSON_OBJECT_FIELDS = ["notificationIDList", "kafkaProducerSaslOptions", "config", "headers"];
const JSON_ARRAY_FIELDS = ["conditions", "kafkaProducerBrokers", "rabbitmqNodes"];
const NUMERIC_FIELDS = [
    "port",
    "interval",
    "retryInterval",
    "resendInterval",
    "maxretries",
    "maxredirects",
    "responseMaxLength",
    "screenshot_delay",
    "ntpStratumThreshold",
    "ntpTimeOffsetThreshold",
    "ntpRootDispersionThreshold",
];
const BOOLEAN_FIELDS = [
    "active",
    "ignoreTls",
    "upsideDown",
    "expiryNotification",
    "domainExpiryNotification",
    "saveResponse",
    "saveErrorResponse",
    "cacheBust",
    "kafkaProducerSsl",
    "kafkaProducerAllowAutoTopicCreation",
    "gamedigGivenPortOnly",
    "retryOnlyOnStatusCodeFailure",
];

/**
 * Parse a JSON cell from a spreadsheet column.
 * @param {string} value Cell value
 * @param {string} field Field name for errors
 * @returns {unknown} Parsed value
 * @throws {Error} When the cell contains invalid JSON
 */
function parseJsonCell(value, field) {
    if (typeof value !== "string") {
        return value;
    }
    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }
    try {
        return JSON.parse(trimmed);
    } catch (e) {
        throw new Error(`${field} must be valid JSON: ${e.message}`);
    }
}

/**
 * Parse CSV text into rows of objects.
 * @param {string} text CSV content
 * @returns {Array<object>} Parsed rows
 */
function parseCsvRows(text) {
    const input = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < input.length; i++) {
        const char = input[i];
        if (inQuotes) {
            if (char === '"') {
                if (input[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                field += char;
            }
        } else if (char === '"') {
            inQuotes = true;
        } else if (char === ",") {
            row.push(field);
            field = "";
        } else if (char === "\n" || char === "\r") {
            if (char === "\r" && input[i + 1] === "\n") {
                i++;
            }
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (field !== "" || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    const nonEmptyRows = rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ""));
    if (nonEmptyRows.length === 0) {
        return [];
    }

    const headers = nonEmptyRows[0].map((header) => header.trim());
    return nonEmptyRows.slice(1).map((cells) => {
        const rowObject = {};
        headers.forEach((header, index) => {
            if (header) {
                rowObject[header] = cells[index] ?? "";
            }
        });
        return rowObject;
    });
}

/**
 * Escape one CSV cell.
 * @param {unknown} value Cell value
 * @returns {string} Escaped CSV cell
 */
function escapeCsvCell(value) {
    if (value === null || value === undefined) {
        return "";
    }
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/[",\r\n]/.test(text)) {
        return `"${text.replaceAll('"', '""')}"`;
    }
    return text;
}

/**
 * Build a monitor import template in CSV and YAML formats.
 * @returns {{csv: string, yaml: string}} Template contents
 */
function buildMonitorImportTemplates() {
    const csvRows = [CSV_COLUMNS.join(",")];
    for (const example of MONITOR_TYPE_EXAMPLES) {
        const common = {};
        const options = {};
        for (const [key, value] of Object.entries(example)) {
            if (CSV_COLUMNS.includes(key)) {
                common[key] = value;
            } else {
                options[key] = value;
            }
        }
        const row = CSV_COLUMNS.map((column) => {
            if (column === "options_json") {
                return Object.keys(options).length > 0 ? JSON.stringify(options) : "";
            }
            return common[column] ?? "";
        });
        csvRows.push(row.map(escapeCsvCell).join(","));
    }

    const yamlHeader = [
        "# UptimeX monitor bulk-import template",
        "# Each item under monitors is one monitor. All monitor-editor fields are accepted.",
        "# The CSV template uses the common columns plus options_json for type-specific fields.",
        "# Add the parent group name or id to place a monitor in an existing group.",
        "",
    ].join("\n");
    const yamlBody = yaml.dump(
        { monitors: MONITOR_TYPE_EXAMPLES },
        {
            lineWidth: -1,
            noRefs: true,
            schema: yaml.JSON_SCHEMA,
        }
    );

    return {
        csv: `${csvRows.join("\n")}\n`,
        yaml: `${yamlHeader}${yamlBody}`,
    };
}

/**
 * Parse a CSV or YAML monitor import file.
 * @param {string} content File content
 * @param {string} format csv or yaml
 * @returns {Array<object>} Raw monitor rows
 * @throws {Error} When the file or format is invalid
 */
function parseMonitorImport(content, format) {
    if (typeof content !== "string" || content.trim() === "") {
        throw new Error("The import file is empty.");
    }

    if (String(format).toLowerCase() === "csv") {
        const rows = parseCsvRows(content);
        return rows.map((row) => {
            const parsed = { ...row };
            if ("options_json" in parsed) {
                const options = parseJsonCell(parsed.options_json, "options_json");
                delete parsed.options_json;
                if (options && typeof options === "object" && !Array.isArray(options)) {
                    Object.assign(parsed, options);
                } else if (options !== undefined) {
                    throw new Error("options_json must be a JSON object.");
                }
            }
            return parsed;
        });
    }

    if (String(format).toLowerCase() === "yaml" || String(format).toLowerCase() === "yml") {
        let parsed;
        try {
            parsed = yaml.load(content, { schema: yaml.JSON_SCHEMA });
        } catch (e) {
            throw new Error(`Invalid YAML: ${e.message}`);
        }
        const monitors = Array.isArray(parsed) ? parsed : parsed?.monitors;
        if (!Array.isArray(monitors)) {
            throw new Error("YAML must contain a monitors array.");
        }
        return monitors;
    }

    throw new Error("Unsupported import format. Use CSV or YAML.");
}

/**
 * Fill server-side defaults and normalize one imported monitor row.
 * @param {object} raw Raw monitor object
 * @returns {object} Normalized monitor payload accepted by the add handler
 * @throws {Error} When a row is invalid
 */
function normalizeImportedMonitor(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Each monitor must be an object.");
    }

    const monitor = { ...DEFAULT_MONITOR, ...raw };
    const type = String(monitor.type || "http").trim().toLowerCase();
    if (!SUPPORTED_MONITOR_TYPES.has(type)) {
        throw new Error(`Unsupported monitor type: ${monitor.type}`);
    }
    if (!String(monitor.name ?? "").trim()) {
        throw new Error("Monitor name is required.");
    }
    monitor.type = type;
    monitor.name = String(monitor.name).trim();
    monitor.description = String(monitor.description ?? "");
    monitor.parent = monitor.parent === "" || monitor.parent == null ? null : monitor.parent;

    for (const field of JSON_OBJECT_FIELDS) {
        const value = monitor[field];
        if (typeof value === "string") {
            const trimmed = value.trim();
            if (!trimmed) {
                monitor[field] = DEFAULT_MONITOR[field];
            } else if (field === "headers") {
                monitor[field] = value;
            } else {
                monitor[field] = parseJsonCell(trimmed, field);
            }
        } else if (field === "headers" && value && typeof value === "object") {
            monitor[field] = JSON.stringify(value);
        }
    }
    for (const field of JSON_ARRAY_FIELDS) {
        if (typeof monitor[field] === "string") {
            monitor[field] = parseJsonCell(monitor[field], field);
        }
    }
    for (const field of NUMERIC_FIELDS) {
        if (monitor[field] === "") {
            monitor[field] = field === "port" ? null : DEFAULT_MONITOR[field];
        } else if (typeof monitor[field] === "string") {
            const number = Number(monitor[field]);
            if (!Number.isFinite(number)) {
                throw new Error(`${field} must be a number.`);
            }
            monitor[field] = number;
        }
    }
    for (const field of BOOLEAN_FIELDS) {
        if (typeof monitor[field] === "string") {
            const value = monitor[field].trim().toLowerCase();
            if (["true", "1", "yes"].includes(value)) {
                monitor[field] = true;
            } else if (["false", "0", "no"].includes(value)) {
                monitor[field] = false;
            } else if (value === "") {
                monitor[field] = DEFAULT_MONITOR[field];
            } else {
                throw new Error(`${field} must be true or false.`);
            }
        }
    }

    const rawStatusCodes = raw.accepted_statuscodes;
    if (rawStatusCodes === undefined || rawStatusCodes === null || rawStatusCodes === "") {
        monitor.accepted_statuscodes = type === "websocket-upgrade" ? ["1000"] : ["200-299"];
    } else {
        if (typeof rawStatusCodes === "string" && rawStatusCodes.trim().startsWith("[")) {
            monitor.accepted_statuscodes = parseJsonCell(rawStatusCodes, "accepted_statuscodes");
        } else if (typeof rawStatusCodes === "string") {
            monitor.accepted_statuscodes = String(rawStatusCodes)
                .split(",")
                .map((code) => code.trim())
                .filter(Boolean);
        } else {
            monitor.accepted_statuscodes = rawStatusCodes;
        }
        if (!Array.isArray(monitor.accepted_statuscodes)) {
            throw new Error("accepted_statuscodes must be an array.");
        }
        monitor.accepted_statuscodes = monitor.accepted_statuscodes.map(String);
    }

    monitor.notificationIDList = monitor.notificationIDList || {};
    monitor.conditions = Array.isArray(monitor.conditions) ? monitor.conditions : [];
    monitor.kafkaProducerBrokers = Array.isArray(monitor.kafkaProducerBrokers)
        ? monitor.kafkaProducerBrokers
        : [];
    monitor.rabbitmqNodes = Array.isArray(monitor.rabbitmqNodes) ? monitor.rabbitmqNodes : [];
    monitor.config = monitor.config && typeof monitor.config === "object" ? monitor.config : {};

    if (type === "push" && !monitor.pushToken) {
        monitor.pushToken = crypto.randomBytes(24).toString("base64url").slice(0, 32);
    }

    return monitor;
}

module.exports = {
    MONITOR_TYPE_EXAMPLES,
    SUPPORTED_MONITOR_TYPES,
    buildMonitorImportTemplates,
    normalizeImportedMonitor,
    parseMonitorImport,
};
