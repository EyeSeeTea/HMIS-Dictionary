import { expect, test } from "../support/fixtures";
import { t } from "../support/i18n";
import { App, SearchPage } from "../support/pages";

const views = [
    { route: "search", key: "layoutSettings_search" },
    { route: "datasets", key: "layoutSettings_datasets" },
    { route: "dossierPrograms", key: "layoutSettings_programs" },
    { route: "dossierIndicators", key: "layoutSettings_indicators" },
];

async function openSettings(app: App, route: string) {
    await app.open(route);
    await app.waitIdle();
    if (route === "search") {
        await new SearchPage(app.page).table.waitLoaded();
        await new SearchPage(app.page).openColumns();
    }
    await app.settings.open();
}

test.describe("3. Layout settings and access levels", () => {
    test("Apply saves to `layoutSettings_<view>` and reloads", async ({ app, api }) => {
        for (const view of views) {
            await api.withKeys([view.key], async () => {
                // Saving needs existing groups of Advanced Users: the stored ones may be another
                // instance's (as MSF's on OCA), so one of this instance is set first
                const [group] = await api.list<any>("userGroups", { fields: "id" });
                const stored = await api.getKey<any>(view.key);
                if (stored)
                    await api.setKey(view.key, { ...stored, advancedUserGroups: [group.id] });
                const before = await api.getKey<any>(view.key);
                await openSettings(app, view.route);
                const box = app.settings.checks(app.settings.rows.nth(1)).nth(2);
                const wasChecked = await box.isChecked();
                await box.click();
                // Slow instances (qa1) take more than the default to reload
                await Promise.all([
                    app.page.waitForEvent("load", { timeout: 120_000 }),
                    app.settings.apply.click(),
                ]);
                await expect
                    .poll(async () => JSON.stringify(await api.getKey(view.key)))
                    .not.toEqual(JSON.stringify(before));
                await app.waitIdle();
                await openSettingsAfterReload(app, view.route);
                expect(await app.settings.checks(app.settings.rows.nth(1)).nth(2).isChecked()).toBe(
                    !wasChecked
                );
            });
        }
    });

    test("Apply with no changes reloads, with the stored value unchanged", async ({ app, api }) => {
        for (const view of views) {
            const stored = JSON.stringify(await api.getKey(view.key));
            await openSettings(app, view.route);
            await Promise.all([app.page.waitForEvent("load"), app.settings.apply.click()]);
            expect(JSON.stringify(await api.getKey(view.key))).toEqual(stored);
        }
    });

    test("Unchecking Admin unchecks the other users and saves the row as -1", async ({
        app,
        api,
    }) => {
        const key = "layoutSettings_datasets";
        await api.withKeys([key], async () => {
            // Saving needs existing groups of Advanced Users, as in the first test
            const [group] = await api.list<any>("userGroups", { fields: "id" });
            const stored = await api.getKey<any>(key);
            if (stored) await api.setKey(key, { ...stored, advancedUserGroups: [group.id] });
            await openSettings(app, "datasets");
            const row = app.settings.row(t("dos_ShortNameElement"));
            const [admin, advanced, normal] = [0, 1, 2].map(i => app.settings.checks(row).nth(i));

            await admin!.uncheck();

            await expect(advanced!).not.toBeChecked();
            await expect(normal!).not.toBeChecked();
            await Promise.all([
                app.page.waitForEvent("load", { timeout: 120_000 }),
                app.settings.apply.click(),
            ]);
            await expect
                .poll(
                    async () =>
                        (await api.getKey<any>(key)).accesses.sections.columns.shortName.access
                )
                .toBe(-1);
        });
    });

    test("Advanced groups: a valid group is saved", async ({ app, api }) => {
        const [group] = await api.list<any>("userGroups", {
            fields: "id,name",
            pageSize: 1,
            paging: true,
        });
        for (const view of views) {
            await api.withKeys([view.key], async () => {
                await openSettings(app, view.route);
                // Only this group: the stored ones may be another instance's, which blocks the save
                await app.settings.groups.clear();
                await app.settings.groups.pick(group.name);
                await Promise.all([app.page.waitForEvent("load"), app.settings.apply.click()]);
                await expect
                    .poll(async () => (await api.getKey<any>(view.key)).advancedUserGroups)
                    .toEqual([group.id]);
            });
        }
    });
});

async function openSettingsAfterReload(app: App, route: string) {
    if (route === "search") {
        await new SearchPage(app.page).table.waitLoaded();
        await new SearchPage(app.page).openColumns();
    }
    await app.settings.open();
}
