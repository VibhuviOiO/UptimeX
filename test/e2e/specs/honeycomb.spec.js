import { expect, test } from "../fixtures";
import { login, restoreSqliteSnapshot } from "../util-test";

test.describe("Monitors view", () => {
    test.beforeEach(async ({ page }) => {
        await restoreSqliteSnapshot(page);
    });

    test.afterAll(async () => {
        await restoreSqliteSnapshot();
    });

    test("shows a service tile and applies the search filter", async ({ page }) => {
        await page.goto("./add");
        await login(page);
        await page.getByTestId("monitor-type-select").selectOption("http");
        await page.getByTestId("friendly-name-input").fill("Honeycomb Service");
        await page.getByTestId("url-input").fill("https://example.com");
        await page.getByTestId("save-button").click();
        await page.waitForURL(/\/$/);

        await page.goto("./monitors");
        await expect(page.getByRole("heading", { name: "Monitors" })).toBeVisible();
        await expect(page.getByTestId("honeycomb-tile")).toHaveCount(1);
        await expect(page.getByTestId("honeycomb-tile")).toContainText("Honeycomb Service");

        await page.getByTestId("honeycomb-search").fill("no-such-service");
        await expect(page.getByTestId("honeycomb-tile")).toHaveCount(0);
        await expect(page.getByText("No monitors found.")).toBeVisible();
    });

    test("uses the Monitors view as the root home page", async ({ page }) => {
        await page.goto("./");
        await login(page);
        await expect(page).toHaveURL(/\/$/);
        await expect(page.getByRole("heading", { name: "Monitors" })).toBeVisible();
    });

    test("returns the first monitor to the honeycomb home", async ({ page }) => {
        await page.goto("./");
        await login(page);
        await page.getByRole("link", { name: /add one/i }).click();
        await page.waitForURL(/\/add\?from=/);

        await page.getByTestId("monitor-type-select").selectOption("push");
        await page.getByTestId("friendly-name-input").fill("First Honeycomb Monitor");
        await page.getByTestId("save-button").click();

        await page.waitForURL(/\/$/);
        await expect(page.getByTestId("honeycomb-tile")).toContainText("First Honeycomb Monitor");
        await expect(page.getByTestId("honeycomb-stats-drawer")).toContainText("First Honeycomb Monitor");
    });
});
