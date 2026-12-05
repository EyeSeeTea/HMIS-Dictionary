import { anything, capture, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import {
    HealthServiceTranslations,
    Translation,
} from "$/domain/entities/HealthServiceTranslations";
import { HealthServiceTextRepository } from "$/domain/repositories/HealthServiceTextRepository";
import { SaveHealthServiceTextUseCase } from "$/domain/usecases/SaveHealthServiceTextUseCase";
import { success } from "./useCaseFixtures";

describe("SaveHealthServiceTextUseCase", () => {
    it("reads the translations, changes the description and saves", async () => {
        const frenchDescription: Translation = {
            property: "DESCRIPTION",
            locale: "fr",
            value: "kept",
        };
        const { repository, useCase } = givenTranslations("hs1", [frenchDescription]);

        await useCase.execute("hs1", "en", "new").toPromise();

        const [saved] = capture(repository.saveTranslations).first();
        expect(saved.translations).toEqual([
            { property: "DESCRIPTION", locale: "en", value: "new" },
            frenchDescription,
        ]);
    });
});

function givenTranslations(healthServiceId: string, translations: Translation[]) {
    const repository = imock<HealthServiceTextRepository>();
    when(repository.getTranslations(healthServiceId)).thenReturn(
        success(
            HealthServiceTranslations.create({
                healthServiceId,
                translations,
            })
        )
    );
    when(repository.saveTranslations(anything())).thenReturn(success(undefined));
    return { repository, useCase: new SaveHealthServiceTextUseCase(instance(repository)) };
}
