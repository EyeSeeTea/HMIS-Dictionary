import { imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { GetHealthServicesUseCase } from "$/domain/usecases/GetHealthServicesUseCase";
import { success } from "./useCaseFixtures";

const groupSet = { id: "services", name: "Services" };
const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetHealthServicesUseCase", () => {
    it("loads them even when the config flag is off, as Dossiers needs them", async () => {
        const settings = createSettings({
            dossierConfigComplete: false,
            healthServiceGroupSet: groupSet,
        });
        const useCase = givenHealthServices(groupSet.id, [healthService]);

        const result = await useCase.execute(settings).toPromise();

        expect(result).toEqual([healthService]);
    });

    it("gives none without a group set (P5)", async () => {
        const noGroupSet = createSettings({ healthServiceGroupSet: undefined });
        const useCase = givenHealthServices(groupSet.id, [healthService]);
        const result = await useCase.execute(noGroupSet).toPromise();

        expect(result).toEqual([]);
    });
});

function givenHealthServices(groupSetId: string, services: HealthService[]) {
    const repository = imock<HealthServiceRepository>();
    when(repository.getHealthServices(groupSetId)).thenReturn(success(services));
    return new GetHealthServicesUseCase(instance(repository));
}
