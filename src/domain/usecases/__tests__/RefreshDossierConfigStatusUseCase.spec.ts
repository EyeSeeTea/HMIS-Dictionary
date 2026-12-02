import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { AttributeRepository } from "$/domain/repositories/AttributeRepository";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { RefreshDossierConfigStatusUseCase } from "$/domain/usecases/RefreshDossierConfigStatusUseCase";
import { fake, success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("RefreshDossierConfigStatusUseCase", () => {
    const attribute = {
        id: defaultMetadataIds.healthServiceAttribute,
        name: "serviceCode",
        dataSetAttribute: true,
        indicatorGroupAttribute: true,
        dataElementAttribute: false,
        programAttribute: false,
    };

    const run = async (options: {
        attributes: (typeof attribute)[];
        healthServices: HealthService[];
        flag: boolean;
    }) => {
        const update = vi.fn(() => success(undefined));
        const useCase = new RefreshDossierConfigStatusUseCase(
            fake<AppSettingsRepository>({ update }),
            fake<AttributeRepository>({ getAll: () => success(options.attributes) }),
            fake<HealthServiceRepository>({
                getHealthServices: () => success(options.healthServices),
            })
        );
        const result = await useCase
            .execute(createSettings({ dossierConfigComplete: options.flag }))
            .toPromise();
        return { update, result };
    };

    it("saves true when everything passes and the flag was false", async () => {
        const { update, result } = await run({
            attributes: [attribute],
            healthServices: [healthService],
            flag: false,
        });

        expect(update).toHaveBeenCalledWith({ dossierConfigComplete: true });
        expect(result.changed).toBe(true);
    });

    it("saves false when another check fails, with the attribute check passing", async () => {
        const { update, result } = await run({
            attributes: [attribute],
            healthServices: [],
            flag: true,
        });

        expect(update).toHaveBeenCalledWith({ dossierConfigComplete: false });
        expect(result.changed).toBe(true);
    });

    it("writes false when the attribute check fails, so the flag does not stay true", async () => {
        const { update, result } = await run({
            attributes: [],
            healthServices: [healthService],
            flag: true,
        });

        expect(update).toHaveBeenCalledWith({ dossierConfigComplete: false });
        expect(result.changed).toBe(true);
    });

    it("does not write when nothing changes", async () => {
        const { update } = await run({
            attributes: [attribute],
            healthServices: [healthService],
            flag: true,
        });

        expect(update).not.toHaveBeenCalled();
    });
});
