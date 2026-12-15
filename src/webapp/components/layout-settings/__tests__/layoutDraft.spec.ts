import { describe, expect, it } from "vitest";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import {
    applyDraft,
    getDraft,
    isSameDraft,
    LayoutDraft,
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

    it("detects changes", () => {
        const draft = getDraft(settings);

        expect(isSameDraft(draft, getDraft(settings))).toBe(true);
        expect(isSameDraft(draft, { ...draft, objectsBasics: "nobody" })).toBe(false);
    });
});
