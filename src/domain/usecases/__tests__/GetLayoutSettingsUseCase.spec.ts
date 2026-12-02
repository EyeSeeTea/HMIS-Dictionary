import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { GetLayoutSettingsUseCase } from "$/domain/usecases/GetLayoutSettingsUseCase";
import { fake, success } from "./useCaseFixtures";

const failure = <T>(message = "failed") => Future.error<Error, T>(new Error(message));

describe("GetLayoutSettingsUseCase", () => {
    const defaults = LayoutSettings.defaults("indicators", "LjRqO9XzQPs");

    it("merges what is stored over the defaults, without saving", async () => {
        const save = vi.fn(() => success(undefined));
        const stored = defaults.update(defaults.sections.slice(0, 1), ["group"]);
        const repository = fake<LayoutSettingsRepository>({ get: () => success(stored), save });

        const result = await new GetLayoutSettingsUseCase(repository)
            .execute("indicators", createSettings())
            .toPromise();

        expect(result.sections).toHaveLength(3);
        expect(result.advancedUserGroupIds).toEqual(["group"]);
        expect(save).not.toHaveBeenCalled();
    });

    it("saves the defaults on first view", async () => {
        const save = vi.fn(() => success(undefined));
        const repository = fake<LayoutSettingsRepository>({ get: () => success(undefined), save });

        await new GetLayoutSettingsUseCase(repository)
            .execute("indicators", createSettings())
            .toPromise();

        expect(save).toHaveBeenCalledTimes(1);
    });

    it("still gives the defaults if saving or reading fails", async () => {
        const failingSave = fake<LayoutSettingsRepository>({
            get: () => success(undefined),
            save: () => failure(),
        });
        const failingGet = fake<LayoutSettingsRepository>({ get: () => failure() });

        for (const repository of [failingSave, failingGet]) {
            const result = await new GetLayoutSettingsUseCase(repository)
                .execute("indicators", createSettings())
                .toPromise();
            expect(result.sections).toEqual(defaults.sections);
        }
    });
});
