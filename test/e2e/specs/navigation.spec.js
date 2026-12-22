import { expect, test } from "../fixtures";
import { login, restoreSqliteSnapshot } from "../util-test";

test.beforeEach(async ({ page }) => {
    await restoreSqliteSnapshot(page);
});

test.describe("Navigation", () => {
    test("Home icon and brand both return to Home and Events is not a nav item", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await expect(page.getByTestId("nav-home")).toBeVisible();
        await expect(page.locator("header .nav-pills").getByRole("button", { name: "Events" })).toHaveCount(0);
        await expect(page.locator("header .nav-pills > li > a[href^='/manage-status-page']")).toHaveCount(0);

        await page.goto("./list");
        await page.getByTestId("monitor-list-page").waitFor();
        await page.getByTestId("nav-home").click();
        await expect(page).toHaveURL(/\/$/);

        await page.goto("./list");
        await page.getByTestId("monitor-list-page").waitFor();
        await page.locator("header .title").click();
        await expect(page).toHaveURL(/\/$/);
    });

    test("Profile menu lists Status Pages before Maintenance and opens its slider", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.locator(".dropdown-profile-pic .nav-link").click();
        const menuItems = page.locator(".dropdown-profile-pic .dropdown-menu .dropdown-item");
        await expect(menuItems.nth(0)).toContainText("Status Pages");
        await expect(menuItems.nth(1)).toContainText("Maintenance");
        await expect(page.locator(".dropdown-profile-pic > .nav-link svg")).toHaveCount(0);
        await expect(
            page.locator(".dropdown-profile-pic .dropdown-menu .dropdown-item", { hasText: "Help" })
        ).toHaveAttribute("href", "https://vibhuvioio.com/uptimex/");

        await menuItems.nth(0).click();
        await expect(page).toHaveURL(/\/manage-status-page\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
    });

    test("The alerts bell opens the full events drawer", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.getByRole("button", { name: "Alerts" }).click();
        await page.getByRole("button", { name: "View all events" }).click();
        await expect(page.getByTestId("honeycomb-events-drawer")).toBeVisible();
    });

    test("legacy dashboard URL redirects to the list view", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.goto("./dashboard");
        await expect(page).toHaveURL(/\/list$/);
        await expect(page.getByTestId("monitor-list-page")).toBeVisible();
        await expect(page.getByTestId("honeycomb-search")).toBeVisible();
        await expect(page.locator(".monitors-shared-header")).toHaveCount(1);
        await expect(page.locator("[data-testid=monitor-list-page] .list-header")).toHaveCount(0);
        await expect(page.getByTestId("monitor-table-header")).toHaveCount(0);
    });

    test("Home and List icon switches load the full opposite view", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.locator(".monitors-shared-header .icon-button").click();
        await page.waitForURL(/\/list$/);
        await expect(page.getByTestId("monitor-list-page")).toBeVisible();

        await page.locator(".monitors-shared-header .icon-button").click();
        await page.waitForURL(/\/$/);
        await expect(page.getByTestId("honeycomb-page")).toBeVisible();
    });
});
