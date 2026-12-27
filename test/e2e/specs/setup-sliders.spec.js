import { expect, test } from "../fixtures";
import { login, openCreatedMonitorDetails, restoreSqliteSnapshot } from "../util-test";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));

test.beforeEach(async ({ page }) => {
    await restoreSqliteSnapshot(page);
});

test.describe("Setup and settings sliders", () => {
    test("Create Monitor opens as a slider from Monitors and List", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);
        await expect(page).toHaveURL(/\/monitors$/);
        await expect(page.getByRole("heading", { name: "Monitors" })).toBeVisible();
        await expect(page.getByTestId("nav-home")).toBeVisible();
        await expect(page.locator("header .nav-pills").getByRole("button", { name: "Events" })).toHaveCount(0);

        await page.locator(".monitors-shared-header a.add-button").click();
        await page.waitForURL(/\/add\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.getByTestId("monitor-type-select")).toBeVisible();

        await page.locator("#monitorGroupSelector + button").click();
        const groupSlider = page.locator(".modal.show.modal-slider");
        await expect(groupSlider).toBeVisible();
        await expect(groupSlider).toHaveClass(/modal-slider-sm/);
        await groupSlider.locator(".btn-secondary").click();
        await expect(groupSlider).toBeHidden();

        await page.locator("[data-testid=form-slider] .form-slider-close").click();
        await expect(page).toHaveURL(/\/monitors$/);

        await page.goto("./list");
        await expect(page.getByTestId("monitor-list-page")).toBeVisible();
        await expect(page.locator(".monitors-shared-header")).toHaveCount(1);
        await expect(page.getByTestId("honeycomb-search")).toBeVisible();
        await expect(page.locator("[data-testid=monitor-list-page] .list-header")).toHaveCount(0);
        await expect(page.getByTestId("monitor-table-header")).toHaveCount(0);

        await page.locator(".monitors-shared-header a.add-button").click();
        await page.waitForURL(/\/add\?from=\/list$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await page.locator("[data-testid=form-slider] .form-slider-close").click();
        await expect(page).toHaveURL(/\/list$/);
    });

    test("Maintenance list and its form open in a slider", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.locator(".dropdown-profile-pic .nav-link").click();
        await page.locator(".dropdown-profile-pic .dropdown-menu .dropdown-item", { hasText: "Maintenance" }).click();
        await expect(page).toHaveURL(/\/maintenance\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.locator(".form-slider-title")).toHaveText("Maintenance");
        await expect(page.getByTestId("monitor-list")).toHaveCount(0);

        await page.locator('a[href^="/add-maintenance"]').click();
        await expect(page).toHaveURL(/\/add-maintenance\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.locator(".form-slider-title")).toHaveText("Schedule Maintenance");
        await expect(page.locator("#name")).toBeVisible();

        await page.locator("[data-testid=form-slider] .form-slider-close").click();
        await expect(page).toHaveURL(/\/monitors$/);
    });

    test("Status Pages opens as a slider and Add Status Page stays in it", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);

        await page.locator(".dropdown-profile-pic .nav-link").click();
        await page.locator(".dropdown-profile-pic .dropdown-menu .dropdown-item").nth(0).click();
        await expect(page).toHaveURL(/\/manage-status-page\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.locator(".form-slider-title")).toHaveText("Status Pages");
        await expect(page.getByTestId("monitor-list")).toHaveCount(0);

        await page.locator('a[href^="/add-status-page"]').click();
        await expect(page).toHaveURL(/\/add-status-page\?from=\/monitors$/);
        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.locator(".form-slider-title")).toHaveText("Add New Status Page");
        await expect(page.getByTestId("name-input")).toBeVisible();

        await page.locator("[data-testid=form-slider] .form-slider-close").click();
        await expect(page).toHaveURL(/\/monitors$/);
    });

    test("Monitor details and edit pages have no sidebar list", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);
        await page.goto("./add");
        await page.getByTestId("monitor-type-select").selectOption("push");
        await page.getByTestId("friendly-name-input").fill("Slider Details Monitor");
        await page.getByTestId("save-button").click();
        await openCreatedMonitorDetails(page);
        await page.goto("./dashboard");
        await page.waitForSelector('[data-testid="monitor-list"] .draggable-item');

        const detailHref = await page.locator('[data-testid="monitor-list"] a.item').first().getAttribute("href");
        await page.goto(detailHref);
        await expect(page).toHaveURL(/\/dashboard\/\d+$/);
        await expect(page.locator("h1")).toContainText("Slider Details Monitor");
        await expect(page.getByTestId("monitor-list")).toHaveCount(0);

        await page.getByRole("link", { name: "Edit" }).click();
        await expect(page).toHaveURL(/\/edit\/\d+$/);
        await expect(page.getByTestId("friendly-name-input")).toBeVisible();
        await expect(page.getByTestId("monitor-list")).toHaveCount(0);
    });

    test("Settings, notification, proxy, Docker host and remote browser setup open as sliders", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);
        await page.goto("./settings/general");

        const settingsSlider = page.getByTestId("form-slider");
        await expect(settingsSlider).toBeVisible();
        await expect(page.locator(".settings-menu")).toBeVisible();
        await expect(page.getByTestId("monitor-list")).toHaveCount(0);

        await page.locator(".settings-menu a", { hasText: "Docker Hosts" }).click();
        await expect(page).toHaveURL(/\/settings\/docker-hosts$/);
        await page.getByRole("button", { name: "Set Up Docker Host" }).click();
        let dialog = page.locator(".modal.show");
        await expect(dialog).toHaveClass(/modal-slider/);
        await expect(dialog).toHaveClass(/modal-slider-sm/);
        await dialog.locator(".btn-close").click();
        await expect(dialog).toBeHidden();

        await page.locator(".settings-menu a", { hasText: "Notifications" }).click();
        await expect(page).toHaveURL(/\/settings\/notifications$/);
        await page.getByRole("button", { name: "Set Up Notification" }).click();
        dialog = page.locator(".modal.show");
        await expect(dialog).toHaveClass(/modal-slider/);
        await dialog.locator(".btn-close").click();
        await expect(dialog).toBeHidden();

        await page.locator(".settings-menu a", { hasText: "Proxies" }).click();
        await expect(page).toHaveURL(/\/settings\/proxies$/);
        await page.getByRole("button", { name: "Set Up Proxy" }).click();
        dialog = page.locator(".modal.show");
        await expect(dialog).toHaveClass(/modal-slider/);
        await dialog.locator(".btn-close").click();
        await expect(dialog).toBeHidden();

        await page.locator(".settings-menu a", { hasText: "Remote Browsers" }).click();
        await expect(page).toHaveURL(/\/settings\/remote-browsers$/);
        await page.getByRole("button", { name: "Add Remote Browser" }).click();
        dialog = page.locator(".modal.show");
        await expect(dialog).toHaveClass(/modal-slider/);
        await expect(dialog).toHaveClass(/modal-slider-sm/);
        await dialog.locator(".btn-close").click();
        await expect(dialog).toBeHidden();

        await settingsSlider.locator(".form-slider-close").click();
        await expect(page).toHaveURL(/\/$/);
    });

    test("About shows the package version", async ({ page }) => {
        await page.goto("./monitors");
        await login(page);
        await page.goto("./settings/about");

        await expect(page.getByTestId("form-slider")).toBeVisible();
        await expect(page.getByText(`Version: ${version}`, { exact: true })).toBeVisible();
        await expect(page.getByText(`Frontend Version: ${version}`, { exact: true })).toBeVisible();
        await expect(page.getByText("Font Twemoji by Twitter licensed under")).toHaveCount(0);
    });
});
