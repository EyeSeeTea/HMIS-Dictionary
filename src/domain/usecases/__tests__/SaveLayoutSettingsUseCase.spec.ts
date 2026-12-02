import { anything, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { UserGroupRepository } from "$/domain/repositories/UserGroupRepository";
import {
    InvalidAdvancedUserGroupsError,
    SaveLayoutSettingsUseCase,
} from "$/domain/usecases/SaveLayoutSettingsUseCase";
import { success } from "./useCaseFixtures";

describe("SaveLayoutSettingsUseCase", () => {
    const layout = LayoutSettings.defaults("search", "LjRqO9XzQPs").update([], ["g1"]);
    const givenAnAdvancedGroup = (groupId: string) => {
        const layouts = imock<LayoutSettingsRepository>();
        when(layouts.save(anything())).thenReturn(success(undefined));
        const groups = imock<UserGroupRepository>();
        when(groups.getAll()).thenReturn(success([{ id: groupId, name: "G" }]));
        const useCase = new SaveLayoutSettingsUseCase(instance(layouts), instance(groups));
        return { layouts, result: useCase.execute(layout).toPromise() };
    };

    it("saves when the advanced groups exist", async () => {
        const { layouts, result } = givenAnAdvancedGroup("g1");

        await result;
        verify(layouts.save(layout)).called();
    });

    it("fails when one does not exist", async () => {
        const { layouts, result } = givenAnAdvancedGroup("other");

        await expect(result).rejects.toBeInstanceOf(InvalidAdvancedUserGroupsError);
        verify(layouts.save(anything())).never();
    });
});
