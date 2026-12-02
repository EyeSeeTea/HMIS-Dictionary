import { anything, capture, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { HealthServiceTranslations } from "$/domain/entities/HealthServiceTranslations";
import { HealthServiceTextRepository } from "$/domain/repositories/HealthServiceTextRepository";
import { SaveHealthServiceTextUseCase } from "$/domain/usecases/SaveHealthServiceTextUseCase";
import { success } from "./useCaseFixtures";

describe("SaveHealthServiceTextUseCase", () => {
    it("reads the translations, changes the description and saves", async () => {
        const repository = givenExistingFrenchDescription();

        await new SaveHealthServiceTextUseCase(instance(repository))
            .execute("hs1", "en", "new")
            .toPromise();

        const [saved] = capture(repository.saveTranslations).first();
        expect(saved.translations).toHaveLength(2);
    });
});

function givenExistingFrenchDescription() {
    const repository = imock<HealthServiceTextRepository>();
    when(repository.getTranslations(anything())).thenReturn(
        success(
            HealthServiceTranslations.create({
                healthServiceId: "hs1",
                translations: [{ property: "DESCRIPTION", locale: "fr", value: "kept" }],
            })
        )
    );
    when(repository.saveTranslations(anything())).thenReturn(success(undefined));
    return repository;
}
