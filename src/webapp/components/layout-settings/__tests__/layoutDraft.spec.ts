import { describe, expect, it } from "vitest";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import {
    applyDraft,
    getDraft,
    isSameDraft,
    LayoutDraft,
} from "$/webapp/components/layout-settings/layoutDraft";

const settings = LayoutSettings.create({
    view: "search",
    advancedUserGroupIds: [],
    sections: [
        {
            key: "basics",
            index: 0,
            translationKey: "",
            access: "everyone",
            columns: [
                { key: "id", index: 0, translationKey: "", access: "admin" },
                { key: "name", index: 1, translationKey: "", access: "everyone" },
            ],
        },
    ],
});

describe("layoutDraft", () => {
    it("reads the access of each row", () => {
        expect(getDraft(settings)).toEqual({
            basics: "everyone",
            "basics.id": "admin",
            "basics.name": "everyone",
        });
    });

    it("returns the same sections when nothing changed", () => {
        expect(applyDraft(settings.sections, getDraft(settings))).toEqual(settings.sections);
    });

    it("applies the access of each row, sections and columns", () => {
        const draft: LayoutDraft = {
            ...getDraft(settings),
            basics: "advanced",
            "basics.name": "nobody",
        };

        const [section] = applyDraft(settings.sections, draft);

        expect(section?.access).toBe("advanced");
        expect(section?.columns.find(c => c.key === "name")?.access).toBe("nobody");
    });

    it("detects changes", () => {
        const draft = getDraft(settings);

        expect(isSameDraft(draft, getDraft(settings))).toBe(true);
        expect(isSameDraft(draft, { ...draft, basics: "nobody" })).toBe(false);
    });
});
