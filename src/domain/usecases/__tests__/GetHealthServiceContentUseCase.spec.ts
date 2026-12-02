import { anything, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { HealthService } from "$/domain/entities/HealthService";
import { DossierRepository } from "$/domain/repositories/DossierRepository";
import { GetHealthServiceContentUseCase } from "$/domain/usecases/GetHealthServiceContentUseCase";
import { success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetHealthServiceContentUseCase", () => {
    it("loads content only for what matches, without the excluded section", async () => {
        const repository = givenDossierContent();
        const content = await new GetHealthServiceContentUseCase(instance(repository))
            .execute(healthService, "Comments")
            .toPromise();

        verify(repository.getSections(anything())).once();
        verify(repository.getSections("ds1")).once();
        expect(content.dataSets[0]?.sections.map(section => section.name)).toEqual(["Section"]);
        expect(content.indicatorGroups.map(group => group.id)).toEqual(["ig1"]);
    });
});

function givenDossierContent() {
    const repository = imock<DossierRepository>();
    when(repository.getSections(anything())).thenReturn(
        success([
            { id: "s1", name: "Section", dataElements: [] },
            { id: "s2", name: "Comments", dataElements: [] },
        ])
    );
    when(repository.getIndicators(anything())).thenReturn(success([]));
    const value = (text: string) => [{ attributeId: "any", value: text }];
    when(repository.getDataSets()).thenReturn(
        success([
            { id: "ds1", name: "Match", attributeValues: value("DS_CD1") },
            { id: "ds2", name: "No match", attributeValues: value("DS_CD2") },
        ])
    );
    when(repository.getIndicatorGroups()).thenReturn(
        success([{ id: "ig1", name: "Match", attributeValues: value("ING_X_CD1") }])
    );
    return repository;
}
