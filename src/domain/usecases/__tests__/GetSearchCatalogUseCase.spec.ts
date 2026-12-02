import {
    anything,
    capture,
    fnmock,
    imock,
    instance,
    verify,
    when,
} from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { SearchRepository } from "$/domain/repositories/SearchRepository";
import { GetSearchCatalogUseCase, SearchStep } from "$/domain/usecases/GetSearchCatalogUseCase";
import { success } from "./useCaseFixtures";

const settings = createSettings();

const user = createUser();

const context = { user, settings };

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetSearchCatalogUseCase", () => {
    it("reports the steps in order", async () => {
        const onStep = fnmock<(step: SearchStep) => void>();
        const useCase = new GetSearchCatalogUseCase(
            instance(givenHealthServices([])),
            givenEmptySearch()
        );

        await useCase.execute(context, instance(onStep)).toPromise();

        expect(
            capture(onStep)
                .all()
                .map(([step]) => step)
        ).toEqual([
            "dataElements",
            "programs",
            "categoryOptionCombos",
            "programIndicators",
            "indicators",
        ]);
    });

    it("only loads health services when the flag is on and there is a group set", async () => {
        const run = async (attrs: Parameters<typeof createSettings>[0]) => {
            const healthServices = givenHealthServices([healthService]);
            await new GetSearchCatalogUseCase(instance(healthServices), givenEmptySearch())
                .execute({ user, settings: createSettings(attrs) })
                .toPromise();
            return verify(healthServices.getHealthServices(anything()));
        };

        (await run({})).once();
        (await run({ dossierConfigComplete: false })).never();
        (await run({ healthServiceGroupSet: undefined })).never();
    });
});

function givenHealthServices(services: HealthService[]) {
    const repository = imock<HealthServiceRepository>();
    when(repository.getHealthServices(anything())).thenReturn(success(services));
    return repository;
}

function givenEmptySearch() {
    const repository = imock<SearchRepository>();
    when(repository.getDataElements()).thenReturn(success([]));
    when(repository.getPrograms()).thenReturn(success([]));
    when(repository.getCategoryOptionCombos()).thenReturn(success([]));
    when(repository.getProgramIndicators()).thenReturn(success([]));
    when(repository.getIndicators()).thenReturn(success([]));
    return instance(repository);
}
