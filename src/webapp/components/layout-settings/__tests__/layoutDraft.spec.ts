import { describe, expect, it } from "vitest";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import {
    applyDraft,
    getDraft,
    isSameDraft,
    LayoutDraft,
    toggleAudience,
} from "$/webapp/components/layout-settings/layoutDraft";

const settings = LayoutSettings.defaults("search", "LjRqO9XzQPs");

describe("layoutDraft", () => {
    it("reads the access of each row", () => {
        const draft = getDraft(settings);

        expect(draft["objectsBasics"]).toBe("everyone");
        expect(draft["objectsBasics.id"]).toBe("admin");
    });

    it("returns the same sections when nothing changed", () => {
        expect(applyDraft(settings.sections, getDraft(settings))).toEqual(settings.sections);
    });

    it("applies the access of each row, sections and columns", () => {
        const draft: LayoutDraft = {
            ...getDraft(settings),
            objectsBasics: "advanced",
            "objectsBasics.name": "nobody",
        };

        const [section] = applyDraft(settings.sections, draft);

        expect(section?.access).toBe("advanced");
        expect(section?.columns.find(c => c.key === "name")?.access).toBe("nobody");
    });

    it("checking an audience also checks the audiences with fewer users", () => {
        expect(toggleAudience("nobody", "everyone", true)).toBe("everyone");
        expect(toggleAudience("nobody", "admin", true)).toBe("admin");
        expect(toggleAudience("admin", "advanced", true)).toBe("advanced");
        expect(toggleAudience("advanced", "admin", true)).toBe("advanced");
    });

    it("unchecking an audience also unchecks the audiences with more users", () => {
        expect(toggleAudience("everyone", "admin", false)).toBe("nobody");
        expect(toggleAudience("everyone", "advanced", false)).toBe("admin");
        expect(toggleAudience("everyone", "everyone", false)).toBe("advanced");
        expect(toggleAudience("admin", "everyone", false)).toBe("admin");
    });

    it("detects changes", () => {
        const draft = getDraft(settings);

        expect(isSameDraft(draft, getDraft(settings))).toBe(true);
        expect(isSameDraft(draft, { ...draft, objectsBasics: "nobody" })).toBe(false);
    });
});
