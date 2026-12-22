import { describe, expect, it } from "vitest";
import { assertValue } from "$/utils/assert";
import { LayoutSettings, withAudience } from "$/domain/entities/LayoutSettings";
import { createSettings } from "./fixtures";
import { createUser } from "./userFixtures";

const advanced = createUser({ userGroups: [{ id: "LjRqO9XzQPs", name: "Advanced" }] });
const admin = createUser({ userGroups: [{ id: "x", name: "Admins" }] });
const plain = createUser();

describe("LayoutSettings", () => {
    const settings = createSettings();
    const programs = LayoutSettings.defaults("programs", "LjRqO9XzQPs");

    it("has the sections of each screen", () => {
        expect(LayoutSettings.defaults("search", "LjRqO9XzQPs").sections.map(s => s.key)).toEqual([
            "objectsBasics",
            "objectsDescriptions",
            "groupsBasics",
            "servicesBasics",
        ]);
        expect(programs.sections).toHaveLength(7);
    });

    it("grants access by level", () => {
        const of = (user: typeof plain) => programs.getPermissions({ user, settings });

        expect(of(plain).canSeeSection("programRules")).toBe(false);
        expect(of(advanced).canSeeSection("programRules")).toBe(true);
        expect(of(admin).canSeeSection("programRules")).toBe(true);
        expect(of(plain).canSeeColumn("programStages", "name")).toBe(true);
        expect(of(plain).canSeeColumn("programStages", "valueType")).toBe(false);
        expect(of(advanced).canSeeColumn("programStages", "valueType")).toBe(true);
    });

    it("admin-only columns are not for advanced users", () => {
        const search = LayoutSettings.defaults("search", "LjRqO9XzQPs");
        const of = (user: typeof plain) => search.getPermissions({ user, settings });

        expect(of(advanced).canSeeColumn("objectsBasics", "id")).toBe(false);
        expect(of(admin).canSeeColumn("objectsBasics", "id")).toBe(true);
    });

    it("nobody access hides from admins", () => {
        const layout = LayoutSettings.create({
            view: "programs",
            advancedUserGroupIds: ["LjRqO9XzQPs"],
            sections: [
                { key: "rules", index: 0, translationKey: "", access: "nobody", columns: [] },
                {
                    key: "stages",
                    index: 1,
                    translationKey: "",
                    access: "everyone",
                    columns: [
                        { key: "name", index: 0, translationKey: "", access: "nobody" },
                        { key: "valueType", index: 1, translationKey: "", access: "admin" },
                    ],
                },
            ],
        });
        const of = (user: typeof plain) => layout.getPermissions({ user, settings });

        for (const user of [admin, advanced, plain]) {
            expect(of(user).canSeeSection("rules")).toBe(false);
            expect(of(user).canSeeColumn("stages", "name")).toBe(false);
        }
        expect(of(admin).canSeeColumn("stages", "valueType")).toBe(true);
    });

    it("a hidden section hides its columns, whatever their own access", () => {
        const layout = LayoutSettings.create({
            view: "programs",
            advancedUserGroupIds: ["LjRqO9XzQPs"],
            sections: [
                {
                    key: "rules",
                    index: 0,
                    translationKey: "",
                    access: "admin",
                    columns: [{ key: "name", index: 0, translationKey: "", access: "everyone" }],
                },
            ],
        });

        const permissions = layout.getPermissions({ user: plain, settings });

        expect(permissions.canSeeColumn("rules", "name")).toBe(false);
    });

    it("showing an audience also shows the audiences with fewer users", () => {
        expect(withAudience("nobody", "everyone", true)).toBe("everyone");
        expect(withAudience("nobody", "admin", true)).toBe("admin");
        expect(withAudience("admin", "advanced", true)).toBe("advanced");
        expect(withAudience("advanced", "admin", true)).toBe("advanced");
    });

    it("hiding an audience also hides the audiences with more users", () => {
        expect(withAudience("everyone", "admin", false)).toBe("nobody");
        expect(withAudience("everyone", "advanced", false)).toBe("admin");
        expect(withAudience("everyone", "everyone", false)).toBe("advanced");
        expect(withAudience("admin", "everyone", false)).toBe("admin");
    });

    it("merging keeps what is stored and adds what is missing, on any screen", () => {
        const defaults = LayoutSettings.defaults("indicators", "LjRqO9XzQPs");
        const formula = assertValue(defaults.sections[0]);
        const numerator = assertValue(defaults.sections[1]);
        const stored = defaults.update(
            [
                { ...numerator, access: "admin", columns: numerator.columns.slice(0, 1) },
                { ...formula, access: "advanced" },
            ],
            ["storedGroup"]
        );

        const merged = stored.mergedOverDefaults();

        expect(merged.advancedUserGroupIds).toEqual(["storedGroup"]);
        expect(merged.sections.map(s => [s.key, s.access])).toEqual([
            ["formula", "advanced"],
            ["numerator", "admin"],
            ["denominator", "everyone"],
        ]);
        expect(merged.sections[1]?.columns.map(c => c.key)).toEqual([
            "type",
            "name",
            "datasets",
            "program",
        ]);
    });
});
