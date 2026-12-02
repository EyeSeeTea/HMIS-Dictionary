import { anything, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { GetLayoutSettingsUseCase } from "$/domain/usecases/GetLayoutSettingsUseCase";
import { success } from "./useCaseFixtures";

const failure = <T>(message = "failed") => Future.error<Error, T>(new Error(message));

describe("GetLayoutSettingsUseCase", () => {
    const defaults = LayoutSettings.defaults("indicators", "LjRqO9XzQPs");

    it("merges what is stored over the defaults, without saving", async () => {
        const stored = defaults.update(defaults.sections.slice(0, 1), ["group"]);
        const repository = givenStoredLayout(stored);

        const result = await new GetLayoutSettingsUseCase(instance(repository))
            .execute("indicators", createSettings())
            .toPromise();

        expect(result.sections).toHaveLength(3);
        expect(result.advancedUserGroupIds).toEqual(["group"]);
        verify(repository.save(anything())).never();
    });

    it("saves the defaults on first view", async () => {
        const repository = givenStoredLayout(undefined);

        await new GetLayoutSettingsUseCase(instance(repository))
            .execute("indicators", createSettings())
            .toPromise();

        verify(repository.save(anything())).once();
    });

    it("still gives the defaults if saving or reading fails", async () => {
        const failingSave = givenStoredLayout(undefined, failure());
        const failingGet = imock<LayoutSettingsRepository>();
        when(failingGet.get(anything())).thenReturn(failure());

        for (const repository of [failingSave, failingGet]) {
            const result = await new GetLayoutSettingsUseCase(instance(repository))
                .execute("indicators", createSettings())
                .toPromise();
            expect(result.sections).toEqual(defaults.sections);
        }
    });
});

function givenStoredLayout(stored: LayoutSettings | undefined, saveResult = success(undefined)) {
    const repository = imock<LayoutSettingsRepository>();
    when(repository.get(anything())).thenReturn(success(stored));
    when(repository.save(anything())).thenReturn(saveResult);
    return repository;
}
