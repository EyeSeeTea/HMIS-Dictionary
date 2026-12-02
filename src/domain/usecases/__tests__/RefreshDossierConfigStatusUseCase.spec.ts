import { AppSettingsAttrs } from "$/domain/entities/AppSettings";
import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { Attribute } from "$/domain/entities/DossierConfigStatus";
import { HealthService } from "$/domain/entities/HealthService";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { AttributeRepository } from "$/domain/repositories/AttributeRepository";
import { HealthServiceRepository } from "$/domain/repositories/HealthServiceRepository";
import { RefreshDossierConfigStatusUseCase } from "$/domain/usecases/RefreshDossierConfigStatusUseCase";
import { success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("RefreshDossierConfigStatusUseCase", () => {
    const adminGroup = { id: "admins", name: "Admins" };
    const attribute: Attribute = {
        id: "service-code",
        name: "serviceCode",
        dataSetAttribute: true,
        indicatorGroupAttribute: true,
        dataElementAttribute: false,
        programAttribute: false,
    };

    it("saves true when everything passes and the flag was false", async () => {
        const { settings, useCase } = givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [healthService],
        });

        const result = await useCase
            .execute(
                givenSettingsWithDossierStatus({
                    adminGroup,
                    healthServiceAttribute: attribute.id,
                    dossierConfigComplete: false,
                })
            )
            .toPromise();

        verify(settings.update(deepEqual({ dossierConfigComplete: true }))).called();
        expect(result.changed).toBe(true);
    });

    it("saves false when another check fails, with the attribute check passing", async () => {
        const { settings, useCase } = givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [],
        });

        const result = await useCase
            .execute(
                givenSettingsWithDossierStatus({
                    adminGroup,
                    healthServiceAttribute: attribute.id,
                    dossierConfigComplete: true,
                })
            )
            .toPromise();

        verify(settings.update(deepEqual({ dossierConfigComplete: false }))).called();
        expect(result.changed).toBe(true);
    });

    it("writes false when the attribute check fails, so the flag does not stay true", async () => {
        const { settings, useCase } = givenDossierConfiguration({
            attributes: [],
            healthServices: [healthService],
        });

        const result = await useCase
            .execute(
                givenSettingsWithDossierStatus({
                    adminGroup,
                    healthServiceAttribute: attribute.id,
                    dossierConfigComplete: true,
                })
            )
            .toPromise();

        verify(settings.update(deepEqual({ dossierConfigComplete: false }))).called();
        expect(result.changed).toBe(true);
    });

    it("does not write when nothing changes", async () => {
        const { settings, useCase } = givenDossierConfiguration({
            attributes: [attribute],
            healthServices: [healthService],
        });

        await useCase
            .execute(
                givenSettingsWithDossierStatus({
                    adminGroup,
                    healthServiceAttribute: attribute.id,
                    dossierConfigComplete: true,
                })
            )
            .toPromise();

        verify(settings.update(anything())).never();
    });
});

function givenDossierConfiguration(options: {
    attributes: Attribute[];
    healthServices: HealthService[];
}) {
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
    return { settings, useCase };
}

function givenSettingsWithDossierStatus({
    adminGroup,
    dossierConfigComplete,
    healthServiceAttribute,
}: Pick<AppSettingsAttrs, "adminGroup" | "dossierConfigComplete"> & {
    healthServiceAttribute: string;
}) {
    const { metadataIds } = createSettings();
    return createSettings({
        adminGroup,
        dossierConfigComplete,
        healthServiceGroupSet: { id: "services", name: "Services" },
        metadataIds: { ...metadataIds, healthServiceAttribute },
    });
}
