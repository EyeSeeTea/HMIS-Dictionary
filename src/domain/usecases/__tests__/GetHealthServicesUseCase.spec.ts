import { anything, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { GetHealthServicesUseCase } from "$/domain/usecases/GetHealthServicesUseCase";
import { success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetHealthServicesUseCase", () => {
    it("loads them even when the config flag is off, as Dossiers needs them", async () => {
        const flagOff = createSettings({ dossierConfigComplete: false });
        const result = await new GetHealthServicesUseCase(givenHealthServices())
            .execute(flagOff)
            .toPromise();

        expect(result).toEqual([healthService]);
    });

    it("gives none without a group set (P5)", async () => {
        const noGroupSet = createSettings({ healthServiceGroupSet: undefined });
        const result = await new GetHealthServicesUseCase(givenHealthServices())
            .execute(noGroupSet)
            .toPromise();

        expect(result).toEqual([]);
    });
});

function givenHealthServices() {
    const repository = imock<HealthServiceRepository>();
    when(repository.getHealthServices(anything())).thenReturn(success([healthService]));
    return instance(repository);
}
