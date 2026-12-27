import { test, expect } from "../fixtures";
import { login, restoreSqliteSnapshot } from "../util-test";

const currentKeyName = "e2e-current-key";

/**
 * Open the API keys settings page, logging in first if needed.
 * @param {import("@playwright/test").Page} page Page
 * @returns {Promise<void>}
 */
async function openAPIKeys(page) {
    await page.goto("./settings/api-keys");
    await Promise.race([
        page.getByRole("button", { name: "Add API Key" }).waitFor(),
        page.getByPlaceholder("Username").waitFor(),
    ]);
    if (await page.getByPlaceholder("Username").isVisible()) {
        await login(page);
    }
    await expect(page.getByRole("button", { name: "Add API Key" })).toBeVisible();
}

/**
 * Create a key through the dialog, so it ends up in the Better Auth table.
 * @param {import("@playwright/test").Page} page Page
 * @param {string} name Key name
 * @returns {Promise<void>}
 */
async function addCurrentKey(page, name) {
    await page.getByRole("button", { name: "Add API Key" }).click();
    await page.locator("#name").fill(name);
    await page.getByLabel("Don't expire").check();
    await page.getByRole("button", { name: "Generate" }).click();
    await expect(page.getByText("Key Added")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator('[data-group="current"]').getByText(name, { exact: true })).toBeVisible();
}

test.describe("API keys settings", () => {
    test.beforeEach(async () => {
        await restoreSqliteSnapshot();
    });

    test("shows the creation date in YYYY-MM-DD HH:MM:SS", async ({ page }) => {
        await openAPIKeys(page);
        await addCurrentKey(page, currentKeyName);

        const currentGroup = page.locator('[data-group="current"]');
        await expect(currentGroup.locator(".date").first()).toHaveText(
            /^Created: \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
        );
    });

});
