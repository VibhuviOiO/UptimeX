#!/usr/bin/env node
import { io } from "socket.io-client";

/**
 * Seed sample groups and monitors in a running UptimeX instance.
 *
 * The HTTP/HTTPS/Redis targets are the lightweight containers in
 * compose.test-targets.yaml. Ping uses host-reachable addresses because Docker
 * port publishing does not forward ICMP to containers.
 */

const monitorDefaults = {
    type: "http",
    name: "",
    parent: null,
    url: "",
    method: "GET",
    interval: 30,
    retryInterval: 30,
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
    kafkaProducerSaslOptions: {
        mechanism: "None",
    },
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
};

const pingDefaults = {
    type: "ping",
    hostname: "127.0.0.1",
    timeout: 10,
    ping_count: 3,
    ping_numeric: true,
    packetSize: 56,
    ping_per_request_timeout: 2,
    interval: 60,
};

const localPingMonitors = Array.from({ length: 25 }, (_, index) => ({
    ...pingDefaults,
    name: `Ping Local ${String(index + 1).padStart(2, "0")}`,
}));

const publicWebsiteMonitors = [
    { name: "HTTPS Google", url: "https://www.google.com" },
    { name: "HTTPS Wikipedia", url: "https://www.wikipedia.org" },
    { name: "HTTPS Microsoft", url: "https://www.microsoft.com" },
    { name: "HTTPS Apple", url: "https://www.apple.com" },
    { name: "HTTPS Mozilla", url: "https://www.mozilla.org" },
    { name: "HTTPS Python", url: "https://www.python.org" },
    { name: "HTTPS Node.js", url: "https://nodejs.org" },
    { name: "HTTPS Docker", url: "https://www.docker.com" },
    { name: "HTTPS Vercel", url: "https://vercel.com" },
    { name: "HTTPS Netlify", url: "https://www.netlify.com" },
    { name: "HTTPS BBC", url: "https://www.bbc.com" },
    { name: "HTTPS Kubernetes", url: "https://kubernetes.io" },
    { name: "HTTPS React", url: "https://react.dev" },
    { name: "HTTPS Vue.js", url: "https://vuejs.org" },
    { name: "HTTPS PostgreSQL", url: "https://www.postgresql.org" },
].map((site) => ({
    ...site,
    type: "http",
    interval: 60,
}));

const demoGroups = [
    {
        name: "Local test targets",
        monitors: [
            {
                name: "HTTP Local Container",
                type: "http",
                url: "http://localhost:8080",
            },
            {
                name: "HTTP Keyword Local",
                type: "keyword",
                url: "http://localhost:8080",
                keyword: "UptimeX",
            },
            {
                name: "HTTP JSON Local",
                type: "json-query",
                url: "http://localhost:8080/status.json",
                jsonPath: "status",
                jsonPathOperator: "==",
                expectedValue: "ok",
            },
            {
                name: "HTTPS Local Container",
                type: "http",
                url: "https://localhost:8443",
                ignoreTls: true,
            },
            {
                name: "Redis Local",
                type: "redis",
                databaseConnectionString: "redis://127.0.0.1:6379",
            },
            ...localPingMonitors,
        ],
    },
    {
        name: "Port checks",
        monitors: [
            {
                name: "Port HTTP Local",
                type: "port",
                hostname: "127.0.0.1",
                port: 8080,
            },
            {
                name: "Port HTTPS Local",
                type: "port",
                hostname: "127.0.0.1",
                port: 8443,
            },
            {
                name: "Port Redis Local",
                type: "port",
                hostname: "127.0.0.1",
                port: 6379,
            },
            {
                name: "Port Public HTTPS",
                type: "port",
                hostname: "example.com",
                port: 443,
            },
        ],
    },
    {
        name: "Network checks",
        monitors: [
            {
                name: "Ping Localhost",
                type: "ping",
                hostname: "127.0.0.1",
                timeout: 10,
                ping_count: 3,
                ping_numeric: true,
                packetSize: 56,
                ping_per_request_timeout: 2,
            },
            {
                name: "Ping Public DNS",
                type: "ping",
                hostname: "1.1.1.1",
                timeout: 10,
                ping_count: 3,
                ping_numeric: true,
                packetSize: 56,
                ping_per_request_timeout: 2,
            },
            {
                name: "DNS Example A",
                type: "dns",
                hostname: "example.com",
                dns_resolve_server: "1.1.1.1",
                dns_resolve_type: "A",
                port: 53,
            },
        ],
    },
    {
        name: "Public websites",
        monitors: [
            {
                name: "HTTPS Example",
                type: "http",
                url: "https://example.com",
                interval: 60,
            },
            {
                name: "HTTPS Cloudflare",
                type: "http",
                url: "https://www.cloudflare.com",
                interval: 60,
            },
            {
                name: "HTTPS GitHub",
                type: "http",
                url: "https://github.com",
                interval: 60,
            },
            ...publicWebsiteMonitors,
        ],
    },
];

const ungroupedMonitors = [
    {
        name: "Example Website",
        type: "http",
        url: "https://example.com",
        interval: 60,
    },
];

/**
 * Print CLI usage.
 * @returns {void}
 */
function printHelp() {
    console.log(`Usage:
  UPTIMEX_URL=http://localhost:3001 \\
  UPTIMEX_USERNAME=admin \\
  UPTIMEX_PASSWORD='...' \\
  npm run seed-demo

Options:
  --url <url>        UptimeX backend URL (default: http://localhost:3001)
  --username <name>  Admin username (or UPTIMEX_USERNAME)
  --password <pass>  Admin password (or UPTIMEX_PASSWORD)
  --help             Show this help

The script skips groups/monitors that already exist by name and is safe to
run more than once. Start the test target containers first:
  docker compose -f compose.test-targets.yaml up -d`);
}

/**
 * Parse a small set of long options.
 * @param {string[]} argv Arguments without node/script
 * @returns {Record<string, string|boolean>} Options
 * @throws {Error} When an option is malformed
 */
function parseArgs(argv) {
    const result = {};
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--help" || arg === "-h") {
            result.help = true;
        } else if (arg.startsWith("--")) {
            const key = arg.slice(2);
            const value = argv[++i];
            if (!value || value.startsWith("--")) {
                throw new Error(`Missing value for ${arg}`);
            }
            result[key] = value;
        } else {
            throw new Error(`Unknown argument: ${arg}`);
        }
    }
    return result;
}

/**
 * Sign in through Better Auth and return the cookie header for Socket.IO.
 * @param {string} baseUrl Backend URL
 * @param {string} username Admin username
 * @param {string} password Admin password
 * @returns {Promise<string>} Cookie header
 */
async function login(baseUrl, username, password) {
    const response = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Origin: baseUrl,
        },
        body: JSON.stringify({ username, password, rememberMe: true }),
    });

    const body = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(`Login failed (${response.status}): ${body?.message || response.statusText}`);
    }
    if (body?.twoFactorRedirect) {
        throw new Error("This admin account has 2FA enabled; disable it or use an API key/session.");
    }

    const setCookies = response.headers.getSetCookie?.() ?? [];
    const cookieHeader = setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
    if (!cookieHeader) {
        throw new Error("Login succeeded but no session cookie was returned.");
    }
    return cookieHeader;
}

/**
 * Connect a socket using the authenticated session cookie.
 * @param {string} baseUrl Backend URL
 * @param {string} cookieHeader Cookie header
 * @returns {Promise<import("socket.io-client").Socket>} Connected socket
 */
async function connectSocket(baseUrl, cookieHeader) {
    const socket = io(baseUrl, {
        autoConnect: false,
        reconnection: false,
        transports: ["websocket"],
        extraHeaders: {
            Cookie: cookieHeader,
        },
    });

    return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.close();
            reject(new Error("Timed out waiting for an authenticated Socket.IO session."));
        }, 15000);

        socket.once("session", (username) => {
            clearTimeout(timer);
            console.log(`Connected as ${username}`);
            resolve(socket);
        });
        socket.once("connect_error", (error) => {
            clearTimeout(timer);
            socket.close();
            reject(error);
        });
        socket.connect();
    });
}

/**
 * Fetch the existing monitor list through the socket API.
 * @param {import("socket.io-client").Socket} socket Authenticated socket
 * @returns {Promise<Record<string, object>>} Monitors keyed by id
 */
async function getMonitorList(socket) {
    return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.off("monitorList", onList);
            reject(new Error("Timed out waiting for the monitor list."));
        }, 15000);
        const onList = (list) => {
            clearTimeout(timer);
            resolve(list);
        };
        socket.once("monitorList", onList);
        socket.emit("getMonitorList", (result) => {
            if (!result?.ok) {
                clearTimeout(timer);
                socket.off("monitorList", onList);
                reject(new Error(result?.msg || "Could not load the monitor list."));
            }
        });
    });
}

/**
 * Add a monitor or group.
 * @param {import("socket.io-client").Socket} socket Authenticated socket
 * @param {object} monitor Monitor payload
 * @returns {Promise<number>} Created monitor id
 */
async function addMonitor(socket, monitor) {
    return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out adding ${monitor.name}`)), 15000);
        socket.emit("add", monitor, (result) => {
            clearTimeout(timer);
            if (result?.ok) {
                resolve(result.monitorID);
            } else {
                reject(new Error(result?.msg || `Could not add ${monitor.name}`));
            }
        });
    });
}

/**
 * Resume a paused monitor/group so its children become active again.
 * @param {import("socket.io-client").Socket} socket Authenticated socket
 * @param {number} monitorID Monitor id
 * @returns {Promise<void>}
 */
async function resumeMonitor(socket, monitorID) {
    return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out resuming monitor #${monitorID}`)), 15000);
        socket.emit("resumeMonitor", monitorID, (result) => {
            clearTimeout(timer);
            if (result?.ok) {
                resolve();
            } else {
                reject(new Error(result?.msg || `Could not resume monitor #${monitorID}`));
            }
        });
    });
}

/**
 * Seed the demo groups and monitors.
 * @returns {Promise<void>}
 */
async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (args.help) {
        printHelp();
        return;
    }

    const baseUrl = String(args.url || process.env.UPTIMEX_URL || "http://localhost:3001").replace(/\/+$/, "");
    const username = args.username || process.env.UPTIMEX_USERNAME;
    const password = args.password || process.env.UPTIMEX_PASSWORD;
    if (!username || !password) {
        printHelp();
        throw new Error("UPTIMEX_USERNAME and UPTIMEX_PASSWORD are required.");
    }

    const cookieHeader = await login(baseUrl, username, password);
    const socket = await connectSocket(baseUrl, cookieHeader);

    try {
        const existingList = await getMonitorList(socket);
        const byName = new Map(Object.values(existingList).map((monitor) => [monitor.name, monitor]));
        let created = 0;
        let skipped = 0;

        for (const group of demoGroups) {
            let groupMonitor = byName.get(group.name);
            if (groupMonitor && groupMonitor.type !== "group") {
                throw new Error(`A non-group monitor named "${group.name}" already exists.`);
            }
            let groupID;
            if (groupMonitor) {
                groupID = groupMonitor.id;
                skipped++;
                console.log(`Skip existing group: ${group.name}`);
                if (groupMonitor.active === false) {
                    await resumeMonitor(socket, groupID);
                    console.log(`  Resumed group: ${group.name}`);
                }
            } else {
                groupID = await addMonitor(socket, {
                    ...monitorDefaults,
                    type: "group",
                    name: group.name,
                    active: true,
                    interval: 60,
                    parent: null,
                });
                created++;
                console.log(`Created group: ${group.name} (#${groupID})`);
            }

            for (const monitor of group.monitors) {
                if (byName.has(monitor.name)) {
                    skipped++;
                    console.log(`  Skip existing monitor: ${monitor.name}`);
                    continue;
                }
                const id = await addMonitor(socket, {
                    ...monitorDefaults,
                    active: true,
                    parent: groupID,
                    ...monitor,
                });
                created++;
                console.log(`  Created monitor: ${monitor.name} (#${id})`);
            }
        }

        for (const monitor of ungroupedMonitors) {
            if (byName.has(monitor.name)) {
                skipped++;
                console.log(`Skip existing ungrouped monitor: ${monitor.name}`);
                continue;
            }
            const id = await addMonitor(socket, {
                ...monitorDefaults,
                active: true,
                parent: null,
                ...monitor,
            });
            created++;
            console.log(`Created ungrouped monitor: ${monitor.name} (#${id})`);
        }

        console.log(`Done: ${created} created, ${skipped} skipped.`);
    } finally {
        socket.close();
    }
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
