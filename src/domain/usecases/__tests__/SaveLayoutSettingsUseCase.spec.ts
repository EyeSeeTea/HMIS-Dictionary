import { describe, expect, it, vi } from "vitest";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { UserGroupRepository } from "$/domain/repositories/UserGroupRepository";
import {
    InvalidAdvancedUserGroupsError,
    SaveLayoutSettingsUseCase,
} from "$/domain/usecases/SaveLayoutSettingsUseCase";
import { fake, success } from "./useCaseFixtures";

describe("SaveLayoutSettingsUseCase", () => {
    const layout = LayoutSettings.defaults("search", "LjRqO9XzQPs").update([], ["g1"]);
    const run = (groupId: string) => {
        const save = vi.fn(() => success(undefined));
        const useCase = new SaveLayoutSettingsUseCase(
            fake<LayoutSettingsRepository>({ save }),
            fake<UserGroupRepository>({ getAll: () => success([{ id: groupId, name: "G" }]) })
        );
        return { save, result: useCase.execute(layout).toPromise() };
    };

    it("saves when the advanced groups exist", async () => {
        const { save, result } = run("g1");

        await result;
        expect(save).toHaveBeenCalledWith(layout);
    });

    it("fails when one does not exist", async () => {
        const { save, result } = run("other");

        await expect(result).rejects.toBeInstanceOf(InvalidAdvancedUserGroupsError);
        expect(save).not.toHaveBeenCalled();
    });
});
