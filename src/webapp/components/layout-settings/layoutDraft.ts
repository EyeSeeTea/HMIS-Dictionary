import { Access, Audience, LayoutSection, LayoutSettings } from "$/domain/entities/LayoutSettings";

/** The access of each row, by key: "section" or "section.column". */
export type LayoutDraft = Record<string, Access>;

export const audiences: Audience[] = ["admin", "advanced", "everyone"];

export function getDraft(settings: LayoutSettings): LayoutDraft {
    return Object.fromEntries(
        settings.sections.flatMap(section => [
            [section.key, section.access],
            ...section.columns.map(column => [`${section.key}.${column.key}`, column.access]),
        ])
    );
}

export function applyDraft(sections: LayoutSection[], draft: LayoutDraft): LayoutSection[] {
    return sections.map(section => ({
        ...section,
        access: draft[section.key] ?? section.access,
        columns: section.columns.map(column => ({
            ...column,
            access: draft[`${section.key}.${column.key}`] ?? column.access,
        })),
    }));
}

export function isSameDraft(a: LayoutDraft, b: LayoutDraft): boolean {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}
