const fs = require("fs");
const path = require("path");
const serverUrl = require("../../playwright.config.js").url;

const dbPath = "./../../data/playwright-test/uptimex.db";

/**
 * @param {TestInfo} testInfo Test info
 * @param {Page} page Page
 * @returns {Promise<void>}
 */
export async function screenshot(testInfo, page) {
    const screenshot = await page.screenshot({ animations: "disabled" });
    await testInfo.attach("screenshot", {
        body: screenshot,
        contentType: "image/png",
    });
}

/**
 * @param {Page} page Page
 * @returns {Promise<void>}
 */
export async function login(page) {
    // Login
    await page.getByPlaceholder("Username").click();
    await page.getByPlaceholder("Username").fill("admin");
    await page.getByPlaceholder("Username").press("Tab");
    await page.getByPlaceholder("Password").fill("UptimeX-E2E-8f4Q2xR9p");
    await page.getByLabel("Remember me").check();
    await page.getByRole("button", { name: "Log in" }).click();
    await page.locator(".dropdown-profile-pic").waitFor({ timeout: 15000 });
}

/**
 * Wait for the new monitor to land on the honeycomb home, then open its
 * traditional details page for tests that still exercise that route.
 * @param {Page} page Page
 * @returns {Promise<string>} Newly-created monitor ID
 */
export async function openCreatedMonitorDetails(page) {
    await page.waitForURL(/\/$/);
    const drawer = page.getByTestId("honeycomb-stats-drawer");
    await drawer.waitFor();
    const monitorID = await drawer.getAttribute("data-monitor-id");

    if (!monitorID) {
        throw new Error("The new monitor's stats drawer did not identify a monitor ID.");
    }

    await page.goto(`./dashboard/${monitorID}`);
    return monitorID;
}

/**
 * Determines if the SQLite database has been created. This indicates setup has completed.
 * @returns {boolean} True if exists
 */
export function getSqliteDatabaseExists() {
    return fs.existsSync(path.resolve(__dirname, dbPath));
}

/**
 * Makes a request to the server to take a snapshot of the SQLite database.
 * @param {Page|null} page Page
 * @returns {Promise<Response>} Promise of response from snapshot request.
 */
export async function takeSqliteSnapshot(page = null) {
    if (page) {
        return page.goto("./_e2e/take-sqlite-snapshot");
    } else {
        return fetch(`${serverUrl}/_e2e/take-sqlite-snapshot`);
    }
}

/**
 * Makes a request to the server to restore the snapshot of the SQLite database.
 * @returns {Promise<Response>} Promise of response from restoration request.
 */
export async function restoreSqliteSnapshot() {
    return fetch(`${serverUrl}/_e2e/restore-sqlite-snapshot`);
}
