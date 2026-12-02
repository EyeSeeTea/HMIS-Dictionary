import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { HealthService } from "$/domain/entities/HealthService";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { AttributeRepository } from "$/domain/repositories/AttributeRepository";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { RefreshDossierConfigStatusUseCase } from "$/domain/usecases/RefreshDossierConfigStatusUseCase";
import { success } from "./useCaseFixtures";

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

    const givenDossierConfiguration = async (options: {
        attributes: (typeof attribute)[];
        healthServices: HealthService[];
        flag: boolean;
    }) => {
        const settings = imock<AppSettingsRepository>();
        when(settings.update(anything())).thenReturn(success(undefined));
        const attributes = imock<AttributeRepository>();
        when(attributes.getAll()).thenReturn(success(options.attributes));
        const services = imock<HealthServiceRepository>();
        when(services.getHealthServices(anything())).thenReturn(success(options.healthServices));
        const useCase = new RefreshDossierConfigStatusUseCase(
            instance(settings),
            instance(attributes),
            instance(services)
        );
        const result = await useCase
            .execute(createSettings({ dossierConfigComplete: options.flag }))
            .toPromise();
        return { settings, result };
    };

    it("saves true when everything passes and the flag was false", async () => {
        const { settings, result } = await givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [healthService],
            flag: false,
        });

        verify(settings.update(deepEqual({ dossierConfigComplete: true }))).called();
        expect(result.changed).toBe(true);
    });

    it("saves false when another check fails, with the attribute check passing", async () => {
        const { settings, result } = await givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [],
            flag: true,
        });

        verify(settings.update(deepEqual({ dossierConfigComplete: false }))).called();
        expect(result.changed).toBe(true);
    });

    it("writes false when the attribute check fails, so the flag does not stay true", async () => {
        const { settings, result } = await givenDossierConfiguration({
            attributes: [],
            healthServices: [healthService],
            flag: true,
        });

        verify(settings.update(deepEqual({ dossierConfigComplete: false }))).called();
        expect(result.changed).toBe(true);
    });

    it("does not write when nothing changes", async () => {
        const { settings } = await givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [healthService],
            flag: true,
        });

        verify(settings.update(anything())).never();
    });
});
