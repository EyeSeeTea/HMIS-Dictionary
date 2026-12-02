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

const groupSet = { id: "services", name: "Services" };

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetSearchCatalogUseCase", () => {
    it("reports the steps in order", async () => {
        const onStep = fnmock<(step: SearchStep) => void>();
        const useCase = new GetSearchCatalogUseCase(
            instance(givenHealthServices([])),
            givenEmptySearch()
        );

        const context = {
            user: createUser(),
            settings: createSettings({
                dossierConfigComplete: true,
                healthServiceGroupSet: groupSet,
            }),
        };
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
        (await loadCatalogAndCheckServiceRequests(true, groupSet)).once();
        (await loadCatalogAndCheckServiceRequests(false, groupSet)).never();
        (await loadCatalogAndCheckServiceRequests(true, undefined)).never();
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

async function loadCatalogAndCheckServiceRequests(
    dossierConfigComplete: boolean,
    healthServiceGroupSet: typeof groupSet | undefined
) {
    const healthServices = givenHealthServices([healthService]);
    await new GetSearchCatalogUseCase(instance(healthServices), givenEmptySearch())
        .execute({
            user: createUser(),
            settings: createSettings({ dossierConfigComplete, healthServiceGroupSet }),
        })
        .toPromise();
    return verify(healthServices.getHealthServices(anything()));
}
