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
    it("saves when the advanced groups exist", async () => {
        const groupId = "g1";
        const layout = layoutWithAdvancedGroup(groupId);
        const { layouts, useCase } = givenAnAdvancedGroup(groupId);

        await useCase.execute(layout).toPromise();
        verify(layouts.save(layout)).called();
    });

    it("fails when one does not exist", async () => {
        const layout = layoutWithAdvancedGroup("missing");
        const { layouts, useCase } = givenAnAdvancedGroup("existing");

        await expect(useCase.execute(layout).toPromise()).rejects.toBeInstanceOf(
            InvalidAdvancedUserGroupsError
        );
        verify(layouts.save(anything())).never();
    });
});

function givenAnAdvancedGroup(groupId: string) {
    const layouts = imock<LayoutSettingsRepository>();
    when(layouts.save(anything())).thenReturn(success(undefined));
    const groups = imock<UserGroupRepository>();
    when(groups.getAll()).thenReturn(success([{ id: groupId, name: "G" }]));
    const useCase = new SaveLayoutSettingsUseCase(instance(layouts), instance(groups));
    return { layouts, useCase };
}

function layoutWithAdvancedGroup(groupId: string) {
    return LayoutSettings.defaults("search", groupId).update([], [groupId]);
}
