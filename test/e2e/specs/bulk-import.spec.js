import { expect, test } from "../fixtures";
import { login, restoreSqliteSnapshot } from "../util-test";
import fs from "node:fs";

test.beforeEach(async ({ page }) => {
    await restoreSqliteSnapshot(page);
});

test.afterAll(async () => {
    await restoreSqliteSnapshot();
});

/**
 * Open the bulk-import dialog on the Monitors home page.
 * @param {import("@playwright/test").Page} page Page
 * @returns {Promise<import("@playwright/test").Locator>} Import dialog
 */
async function openImportDialog(page) {
    await page.goto("./monitors");
    await login(page);
    await page.getByTestId("honeycomb-bulk-import-button").click();

    const modal = page.getByTestId("monitor-import-dialog");
    await expect(modal).toHaveClass(/show/);
    await expect(modal.getByTestId("import-download-yaml")).toBeEnabled();
    return modal;
}

/**
 * Download one of the import templates.
 * @param {import("@playwright/test").Page} page Page
 * @param {import("@playwright/test").Locator} modal Import dialog
 * @param {"csv"|"yaml"} format Template format
 * @returns {Promise<{name: string, mimeType: string, buffer: Buffer}>} File payload
 */
async function downloadTemplate(page, modal, format) {
    const downloadPromise = page.waitForEvent("download");
    await modal.getByTestId(`import-download-${format}`).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`uptimex-monitor-import-template.${format}`);
    const path = await download.path();
    expect(path).toBeTruthy();
    return {
        name: download.suggestedFilename(),
        mimeType: format === "csv" ? "text/csv" : "application/x-yaml",
        buffer: fs.readFileSync(path),
    };
}

test.describe("Bulk monitor import", () => {
    test("downloads templates and imports every monitor type from YAML", async ({ page }) => {
        test.setTimeout(90000);
        const modal = await openImportDialog(page);

        await downloadTemplate(page, modal, "csv");
        const yamlFile = await downloadTemplate(page, modal, "yaml");

        const startButton = modal.getByTestId("import-start-button");
        await expect(startButton).toBeDisabled();
        await modal.getByTestId("import-file-input").setInputFiles(yamlFile);
        await expect(startButton).toBeEnabled();
        await modal.locator("#import-start-monitors").uncheck();
        await startButton.click();

        await expect(modal.getByText("Import complete")).toBeVisible({ timeout: 60000 });
        await expect(modal).toContainText("Imported 34, failed 0.");

        await modal.locator(".modal-footer").getByRole("button", { name: "Close" }).click();
        await expect(modal).not.toHaveClass(/show/);

        // Imported monitors are paused because Start imported monitors was unchecked.
        await page.goto("./list");
        await page.locator("[data-testid=monitor-list-page]").waitFor();
        await page.getByTestId("honeycomb-search").fill("Example HTTP");
        const row = page.locator("[data-testid=monitor-list] .table-row").filter({
            hasText: "Example HTTP",
        });
        await expect(row).toBeVisible();
        await expect(row).toContainText("Paused");
    });

    test("imports CSV, reports row errors, and creates a missing parent group", async ({ page }) => {
        const modal = await openImportDialog(page);
        const csv = [
            "name,type,parent,url",
            "E2E Auto Child,http,E2E Auto Group,https://example.com",
            "E2E Bad Row,not-a-real-type,,",
        ].join("\n");

        await modal.getByTestId("import-file-input").setInputFiles({
            name: "bulk-import-errors.csv",
            mimeType: "text/csv",
            buffer: Buffer.from(csv),
        });
        await modal.locator("#import-start-monitors").uncheck();
        await modal.getByTestId("import-start-button").click();

        await expect(modal.getByText("Import complete")).toBeVisible({ timeout: 60000 });
        await expect(modal).toContainText("Imported 1, failed 1.");
        await expect(modal).toContainText("Unsupported monitor type: not-a-real-type");

        await modal.locator(".modal-footer").getByRole("button", { name: "Close" }).click();
        await expect(modal).not.toHaveClass(/show/);

        await page.goto("./list");
        await page.locator("[data-testid=monitor-list-page]").waitFor();
        await page.getByTestId("honeycomb-search").fill("E2E Auto Group");
        const groupRow = page.locator("[data-testid=monitor-list] .table-row").filter({
            hasText: "E2E Auto Group",
        });
        await expect(groupRow).toBeVisible();
        await expect(groupRow.locator(".monitor-type")).toHaveText("Group");
        await groupRow.getByTestId("monitor-collapse").click();
        await expect(
            page.locator("[data-testid=monitor-list] .table-row").filter({ hasText: "E2E Auto Child" })
        ).toBeVisible();
    });
});
