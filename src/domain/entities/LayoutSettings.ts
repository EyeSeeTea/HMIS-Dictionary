import { assertValue } from "$/utils/assert";
import { Maybe } from "$/utils/ts-utils";
import { AccessContext } from "./AppSettings";
import { Struct } from "./generic/Struct";
import { layoutDefaults } from "./layoutDefaults";
import { Id } from "./Ref";
import { User } from "./User";

export type LayoutView = "search" | "datasets" | "indicators" | "programs";

export type Access = "nobody" | "admin" | "advanced" | "everyone";

export const accessLevels: Access[] = ["nobody", "admin", "advanced", "everyone"];

export type Audience = Exclude<Access, "nobody">;

export function isSeenBy(access: Access, audience: Audience): boolean {
    return accessLevels.indexOf(access) >= accessLevels.indexOf(audience);
}

export function withAudience(access: Access, audience: Audience, seen: boolean): Access {
    if (seen) return isSeenBy(access, audience) ? access : audience;
    if (!isSeenBy(access, audience)) return access;

    return assertValue(accessLevels[accessLevels.indexOf(audience) - 1]);
}

export type LayoutColumn = { key: string; index: number; translationKey: string; access: Access };

export type LayoutSection = LayoutColumn & { columns: LayoutColumn[] };

export type LayoutSettingsAttrs = {
    view: LayoutView;
    advancedUserGroupIds: Id[];
    sections: LayoutSection[];
};

export class LayoutSettings extends Struct<LayoutSettingsAttrs>() {
    /** For a screen whose settings were never saved. */
    static defaults(view: LayoutView, advancedUserGroupId: Maybe<Id>): LayoutSettings {
        return LayoutSettings.create({
            view: view,
            advancedUserGroupIds: advancedUserGroupId ? [advancedUserGroupId] : [],
            sections: layoutDefaults[view],
        });
    }

    /** Keeps what is stored, and adds the sections and columns missing from it. */
    mergedOverDefaults(): LayoutSettings {
        const defaults = layoutDefaults[this.view];

        return this._update({
            sections: sortByIndex(
                mergeByKey(defaults, this.sections, (defaultSection, section) => ({
                    ...section,
                    columns: sortByIndex(
                        mergeByKey(defaultSection.columns, section.columns, (_, column) => column)
                    ),
                }))
            ),
        });
    }

    isAdvancedUser(user: User): boolean {
        return user.belongsToAnyGroup(this.advancedUserGroupIds);
    }

    getPermissions(context: AccessContext): LayoutPermissions {
        const isAdmin = context.settings.isAdmin(context.user);
        const isAdvanced = this.isAdvancedUser(context.user);
        const audience: Audience = isAdmin ? "admin" : isAdvanced ? "advanced" : "everyone";

        const canAccess = (access: Access): boolean => isSeenBy(access, audience);

        // A hidden section hides its columns too, whatever their own access
        const allowed = this.sections
            .filter(section => canAccess(section.access))
            .flatMap(section => [
                section.key,
                ...section.columns
                    .filter(column => canAccess(column.access))
                    .map(column => `${section.key}.${column.key}`),
            ]);

        return LayoutPermissions.create({ allowed: new Set(allowed) });
    }

    update(sections: LayoutSection[], advancedUserGroupIds: Id[]): LayoutSettings {
        return this._update({ sections, advancedUserGroupIds });
    }
}

export type LayoutPermissionsAttrs = { allowed: Set<string> };

export class LayoutPermissions extends Struct<LayoutPermissionsAttrs>() {
    canSeeSection(section: string): boolean {
        return this.allowed.has(section);
    }

    canSeeColumn(section: string, column: string): boolean {
        return this.allowed.has(`${section}.${column}`);
    }
}

function mergeByKey<T extends { key: string }>(
    defaults: T[],
    stored: T[],
    merge: (defaultItem: T, storedItem: T) => T
): T[] {
    const missing = defaults.filter(item => !stored.some(other => other.key === item.key));

    const merged = stored.map(item => {
        const defaultItem = defaults.find(other => other.key === item.key);
        return defaultItem ? merge(defaultItem, item) : item;
    });

    return [...merged, ...missing];
}

function sortByIndex<T extends { index: number }>(items: T[]): T[] {
    return [...items].sort((a, b) => a.index - b.index);
}
