import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { SearchRepository } from "$/domain/repositories/SearchRepository";
import { GetSearchCatalogUseCase } from "$/domain/usecases/GetSearchCatalogUseCase";
import { fake, success } from "./useCaseFixtures";

const settings = createSettings();

const user = createUser();

const context = { user, settings };

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetSearchCatalogUseCase", () => {
    const search = fake<SearchRepository>({
        getDataElements: () => success([]),
        getPrograms: () => success([]),
        getCategoryOptionCombos: () => success([]),
        getProgramIndicators: () => success([]),
        getIndicators: () => success([]),
    });

    it("reports the steps in order", async () => {
        const onStep = vi.fn();
        const useCase = new GetSearchCatalogUseCase(
            fake<HealthServiceRepository>({ getHealthServices: () => success([]) }),
            search
        );

        await useCase.execute(context, onStep).toPromise();

        expect(onStep.mock.calls.map(([step]) => step)).toEqual([
            "dataElements",
            "programs",
            "categoryOptionCombos",
            "programIndicators",
            "indicators",
        ]);
    });

    it("only loads health services when the flag is on and there is a group set", async () => {
        const run = async (attrs: Parameters<typeof createSettings>[0]) => {
            const getHealthServices = vi.fn(() => success([healthService]));
            await new GetSearchCatalogUseCase(
                fake<HealthServiceRepository>({ getHealthServices }),
                search
            )
                .execute({ user, settings: createSettings(attrs) })
                .toPromise();
            return getHealthServices.mock.calls.length;
        };

        expect(await run({})).toBe(1);
        expect(await run({ dossierConfigComplete: false })).toBe(0);
        expect(await run({ healthServiceGroupSet: undefined })).toBe(0);
    });
});
