import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { GetHealthServicesUseCase } from "$/domain/usecases/GetHealthServicesUseCase";
import { fake, success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetHealthServicesUseCase", () => {
    const repository = fake<HealthServiceRepository>({
        getHealthServices: () => success([healthService]),
    });

    it("loads them even when the config flag is off, as Dossiers needs them", async () => {
        const flagOff = createSettings({ dossierConfigComplete: false });
        const result = await new GetHealthServicesUseCase(repository).execute(flagOff).toPromise();

        expect(result).toEqual([healthService]);
    });

    it("gives none without a group set (P5)", async () => {
        const noGroupSet = createSettings({ healthServiceGroupSet: undefined });
        const result = await new GetHealthServicesUseCase(repository)
            .execute(noGroupSet)
            .toPromise();

        expect(result).toEqual([]);
    });
});
