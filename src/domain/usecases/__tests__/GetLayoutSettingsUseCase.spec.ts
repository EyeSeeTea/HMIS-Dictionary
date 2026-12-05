import { anything, capture, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { GetLayoutSettingsUseCase } from "$/domain/usecases/GetLayoutSettingsUseCase";
import { success } from "./useCaseFixtures";

describe("GetLayoutSettingsUseCase", () => {
    const advancedUserGroup = "default-group";
    const defaults = LayoutSettings.defaults("indicators", advancedUserGroup);
    const settings = createSettings({
        metadataIds: { ...createSettings().metadataIds, advancedUserGroup },
    });

    it("merges what is stored over the defaults, without saving", async () => {
        const stored = defaults.update(
            [
                {
                    key: "numerator",
                    index: 1,
                    translationKey: "dos_NumeratorIndicator",
                    access: "everyone",
                    columns: [
                        {
                            key: "name",
                            index: 1,
                            translationKey: "dos_NameIndicator",
                            access: "everyone",
                        },
                    ],
                },
            ],
            ["group"]
        );
        const repository = givenStoredLayout(stored);

        const result = await new GetLayoutSettingsUseCase(instance(repository))
            .execute("indicators", settings)
            .toPromise();

        const numerator = result.sections.find(section => section.key === "numerator");
        expect(numerator?.columns.find(column => column.key === "name")?.access).toBe("everyone");
        expect(result.sections.filter(section => section.key !== "numerator")).toEqual(
            defaults.sections.filter(section => section.key !== "numerator")
        );
        expect(result.advancedUserGroupIds).toEqual(["group"]);
        verify(repository.save(anything())).never();
    });

    it("saves the defaults on first view", async () => {
        const repository = givenStoredLayout(undefined);

        await new GetLayoutSettingsUseCase(instance(repository))
            .execute("indicators", settings)
            .toPromise();

        verify(repository.save(anything())).once();
        expect(capture(repository.save).first()[0]).toEqual(defaults);
    });

    it("still gives the defaults if saving or reading fails", async () => {
        const failingSave = givenStoredLayout(undefined, failure());
        const failingGet = imock<LayoutSettingsRepository>();
        when(failingGet.get(anything())).thenReturn(failure());

        for (const repository of [failingSave, failingGet]) {
            const result = await new GetLayoutSettingsUseCase(instance(repository))
                .execute("indicators", settings)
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

const failure = <T>(message = "failed") => Future.error<Error, T>(new Error(message));
