import { describe, expect, it, vi } from "vitest";
import { HealthServiceTranslations } from "$/domain/entities/HealthServiceTranslations";
import { HealthServiceTextRepository } from "$/domain/repositories/HealthServiceTextRepository";
import { SaveHealthServiceTextUseCase } from "$/domain/usecases/SaveHealthServiceTextUseCase";
import { fake, success } from "./useCaseFixtures";

describe("SaveHealthServiceTextUseCase", () => {
    it("reads the translations, changes the description and saves", async () => {
        const saveTranslations = vi.fn(() => success(undefined));
        const repository = fake<HealthServiceTextRepository>({
            getTranslations: () =>
                success(
                    HealthServiceTranslations.create({
                        healthServiceId: "hs1",
                        translations: [{ property: "DESCRIPTION", locale: "fr", value: "kept" }],
                    })
                ),
            saveTranslations,
        });

        await new SaveHealthServiceTextUseCase(repository).execute("hs1", "en", "new").toPromise();

        const [saved] = saveTranslations.mock.calls[0] as unknown as [HealthServiceTranslations];
        expect(saved.translations).toHaveLength(2);
    });
});
