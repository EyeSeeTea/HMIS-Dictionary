import { anything, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { DossierCandidate, DossierSection } from "$/domain/entities/Dossier";
import { HealthService } from "$/domain/entities/HealthService";
import { DossierRepository } from "$/domain/repositories/DossierRepository";
import { GetHealthServiceContentUseCase } from "$/domain/usecases/GetHealthServiceContentUseCase";
import { success } from "./useCaseFixtures";

describe("GetHealthServiceContentUseCase", () => {
    it("loads content only for what matches, without the excluded section", async () => {
        const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });
        const { repository, useCase } = givenDossierContent({
            dataSets: [candidate("ds1", "DS_CD1"), candidate("ds2", "DS_CD2")],
            indicatorGroups: [candidate("ig1", "ING_X_CD1")],
            sections: [section("s1", "Section"), section("s2", "Comments")],
        });

        const content = await useCase.execute(healthService, "Comments").toPromise();

        verify(repository.getSections(anything())).once();
        verify(repository.getSections("ds1")).once();
        expect(content.dataSets[0]?.sections.map(section => section.name)).toEqual(["Section"]);
        expect(content.indicatorGroups.map(group => group.id)).toEqual(["ig1"]);
    });
});

function candidate(id: string, value: string): DossierCandidate {
    return { id, name: id, attributeValues: [{ attributeId: "service-code", value }] };
}

function section(id: string, name: string): DossierSection {
    return { id, name, dataElements: [] };
}

function givenDossierContent({
    dataSets,
    indicatorGroups,
    sections,
}: {
    dataSets: DossierCandidate[];
    indicatorGroups: DossierCandidate[];
    sections: DossierSection[];
}) {
    const repository = imock<DossierRepository>();
    when(repository.getSections(anything())).thenReturn(success(sections));
    when(repository.getIndicators(anything())).thenReturn(success([]));
    when(repository.getDataSets()).thenReturn(success(dataSets));
    when(repository.getIndicatorGroups()).thenReturn(success(indicatorGroups));
    return { repository, useCase: new GetHealthServiceContentUseCase(instance(repository)) };
}
