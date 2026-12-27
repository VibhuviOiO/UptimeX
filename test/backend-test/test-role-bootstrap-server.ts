import { test } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { io as socketClient, type Socket } from "socket.io-client";

const dataDir = path.join(process.cwd(), "data/test-role-bootstrap-server");
const bootstrapFile = path.join(process.cwd(), "data/test-role-bootstrap-server.yml");

const users = {
    admin: "Role-Test-Admin-9f4Q2xR9p",
    editor: "Role-Test-Editor-8f4Q2xR9p",
    viewer: "Role-Test-Viewer-7f4Q2xR9p",
};

const bootstrapYaml = `
version: 1
users:
  - username: role-admin
    role: admin
    password: { env: ROLE_TEST_ADMIN_PASSWORD }
  - username: role-editor
    role: editor
    password: { env: ROLE_TEST_EDITOR_PASSWORD }
  - username: role-viewer
    role: viewer
    password: { env: ROLE_TEST_VIEWER_PASSWORD }
monitorGroups:
  - name: Production
    active: false
monitors:
  - name: Protected API
    type: http
    group: Production
    active: false
    url: https://url-user:url-password@example.com/api
    basic_auth_pass: monitor-secret
`;

/**
 * Get a free local TCP port.
 * @returns Free port
 */
function getFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const address = server.address() as net.AddressInfo;
            server.close(() => resolve(address.port));
        });
    });
}

/**
 * Wait for the server to answer.
 * @param url Health-check URL
 * @param timeoutMs Maximum wait
 */
async function waitForServer(url: string, timeoutMs = 90000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            if ((await fetch(url)).ok) {
                return;
            }
        } catch (error) {
            // Not listening yet.
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

/**
 * Sign in and return the cookie header for a Socket.IO connection.
 * @param baseUrl Server base URL
 * @param username Username
 * @param password Password
 * @returns Cookie header
 */
async function login(baseUrl: string, username: string, password: string): Promise<string> {
    const response = await fetch(`${baseUrl}/api/auth/sign-in/username`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
    });

    assert.strictEqual(response.status, 200, `login failed for ${username}`);
    const setCookies = response.headers.getSetCookie?.() ?? [];

    return setCookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

/**
 * Open a socket and wait until its role is known.
 * @param baseUrl Server base URL
 * @param cookie Cookie header
 * @returns Connected socket and role
 */
async function connectSocket(baseUrl: string, cookie: string): Promise<{ socket: Socket; role: string | null }> {
    return new Promise((resolve, reject) => {
        const socket = socketClient(baseUrl, {
            autoConnect: false,
            transports: ["websocket"],
            extraHeaders: { Cookie: cookie },
            reconnection: false,
            forceNew: true,
        });
        const timer = setTimeout(() => {
            socket.close();
            reject(new Error("Socket did not receive a role."));
        }, 15000);

        socket.once("userRole", (role: string | null) => {
            clearTimeout(timer);
            resolve({ socket, role });
        });
        socket.once("connect_error", reject);
        socket.connect();
    });
}

/**
 * Emit an event and wait for its acknowledgement.
 * @param socket Connected socket
 * @param event Event name
 * @param args Event arguments
 * @returns Acknowledgement object
 */
function emitAck(socket: Socket, event: string, ...args: unknown[]): Promise<any> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No acknowledgement for ${event}`)), 15000);
        socket.emit(event, ...args, (response: any) => {
            clearTimeout(timer);
            resolve(response);
        });
    });
}

/**
 * Wait for one server-pushed socket event.
 * @param socket Connected socket
 * @param event Event name
 * @returns Event payload
 */
function waitForSocketEvent(socket: Socket, event: string): Promise<any> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`No "${event}" event`)), 15000);
        socket.once(event, (payload: any) => {
            clearTimeout(timer);
            resolve(payload);
        });
    });
}

test("YAML bootstrap and role enforcement work through the real server", { timeout: 180000 }, async (t) => {
    fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    fs.mkdirSync(path.dirname(bootstrapFile), { recursive: true });
    fs.writeFileSync(bootstrapFile, bootstrapYaml);

    const port = await getFreePort();
    const baseEnv = { ...process.env };
    delete baseEnv.UK_INITIAL_ADMIN_USERNAME;
    delete baseEnv.UK_INITIAL_ADMIN_PASSWORD;
    const child: ChildProcess = spawn(process.execPath, ["--import=tsx", "server/server.js"], {
        cwd: process.cwd(),
        env: {
            ...baseEnv,
            DATA_DIR: dataDir,
            UPTIMEX_PORT: String(port),
            UPTIMEX_DB_TYPE: "sqlite",
            UPTIMEX_DISABLE_LEAK_PWD_CHECK: "1",
            UPTIMEX_BOOTSTRAP_FILE: bootstrapFile,
            ROLE_TEST_ADMIN_PASSWORD: users.admin,
            ROLE_TEST_EDITOR_PASSWORD: users.editor,
            ROLE_TEST_VIEWER_PASSWORD: users.viewer,
        },
        stdio: ["ignore", "pipe", "pipe"],
    });

    let output = "";
    child.stdout?.on("data", (data) => (output += data.toString()));
    child.stderr?.on("data", (data) => (output += data.toString()));
    const baseUrl = `http://127.0.0.1:${port}`;
    const sockets: Socket[] = [];

    t.after(async () => {
        for (const socket of sockets) {
            socket.close();
        }
        if (child.exitCode === null) {
            child.kill();
            await new Promise((resolve) => {
                const timer = setTimeout(resolve, 5000);
                child.once("exit", () => {
                    clearTimeout(timer);
                    resolve(undefined);
                });
            });
        }
        fs.rmSync(bootstrapFile, { force: true });
        fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    });

    try {
        await waitForServer(`${baseUrl}/api/entry-page`);
    } catch (error) {
        throw new Error(`${(error as Error).message}\n${output.slice(-8000)}`);
    }

    const admin = await connectSocket(baseUrl, await login(baseUrl, "role-admin", users.admin));
    const editor = await connectSocket(baseUrl, await login(baseUrl, "role-editor", users.editor));
    const viewer = await connectSocket(baseUrl, await login(baseUrl, "role-viewer", users.viewer));
    sockets.push(admin.socket, editor.socket, viewer.socket);

    assert.strictEqual(admin.role, "admin");
    assert.strictEqual(editor.role, "editor");
    assert.strictEqual(viewer.role, "viewer");

    const nextMonitorList = waitForSocketEvent(viewer.socket, "monitorList");
    assert.strictEqual((await emitAck(viewer.socket, "getMonitorList")).ok, true);
    const viewerMonitorList = await nextMonitorList;
    const protectedMonitor = Object.values(viewerMonitorList).find(
        (entry: any) => entry.name === "Protected API"
    ) as { id: number };
    assert.ok(protectedMonitor);

    const viewerMonitor = await emitAck(viewer.socket, "getMonitor", protectedMonitor.id);
    assert.strictEqual(viewerMonitor.ok, true);
    assert.strictEqual(viewerMonitor.monitor.includeSensitiveData, false);
    assert.strictEqual(viewerMonitor.monitor.basic_auth_pass, undefined);
    assert.ok(!String(viewerMonitor.monitor.url).includes("url-password"));
    const editorMonitor = await emitAck(editor.socket, "getMonitor", protectedMonitor.id);
    assert.strictEqual(editorMonitor.monitor.basic_auth_pass, "monitor-secret");

    // Use getTags as a simple viewer-readable operation independent of event-list payload shape.
    assert.strictEqual((await emitAck(viewer.socket, "getTags")).ok, true);

    const viewerEdit = await emitAck(viewer.socket, "addTag", { name: "viewer-must-not-create", color: "#ff0000" });
    assert.strictEqual(viewerEdit.code, "FORBIDDEN");
    const viewerSettings = await emitAck(viewer.socket, "getSettings");
    assert.strictEqual(viewerSettings.code, "FORBIDDEN");

    const editorEdit = await emitAck(editor.socket, "addTag", { name: "editor-tag", color: "#00aa00" });
    assert.strictEqual(editorEdit.ok, true);
    const editorSettings = await emitAck(editor.socket, "getSettings");
    assert.strictEqual(editorSettings.code, "FORBIDDEN");
    const editorKeys = await emitAck(editor.socket, "getAPIKeyList");
    assert.strictEqual(editorKeys.code, "FORBIDDEN");

    const adminSettings = await emitAck(admin.socket, "getSettings");
    assert.strictEqual(adminSettings.ok, true);
    assert.strictEqual(typeof adminSettings.data.serverTimezone, "string");

    const viewerAfter = await emitAck(viewer.socket, "getTags");
    assert.ok(!viewerAfter.tags.some((tag: { name: string }) => tag.name === "viewer-must-not-create"));
    const editorAfter = await emitAck(editor.socket, "getTags");
    assert.ok(editorAfter.tags.some((tag: { name: string }) => tag.name === "editor-tag"));

    // Setup cannot be claimed after bootstrap created the users.
    const setupResponse = await fetch(`${baseUrl}/api/setup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "intruder", password: "Another-Test-9x4Q2xR" }),
    });
    const setupBody = await setupResponse.json().catch(() => null);
    assert.ok(!(setupResponse.status === 200 && setupBody?.ok === true));
});
