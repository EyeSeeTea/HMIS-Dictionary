import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { DataSetRepository } from "$/domain/repositories/DataSetRepository";
import { GetDataSetsUseCase } from "$/domain/usecases/GetDataSetsUseCase";
import { OrgUnitRepository } from "$/domain/repositories/OrgUnitRepository";
import { success } from "./useCaseFixtures";

describe("GetDataSetsUseCase", () => {
    it("limits the list to the org units of the user only when the setting is on", async () => {
        const rootId = "root";
        const { useCase, dataSets } = givenDataSetsForOrgUnits([rootId]);
        const excludedDataSetId = "excluded";
        const settings = givenDataSetExclusion(excludedDataSetId, {
            limitSelectorsToUserOrgUnits: true,
        });

        await useCase.execute(settings).toPromise();

        verify(
            dataSets.getAllInOrgUnits(deepEqual([excludedDataSetId]), deepEqual([rootId]))
        ).called();
        verify(dataSets.getAll(anything())).never();
    });

    it("excludes blacklisted data sets, unless linked by name", async () => {
        const excludedDataSetId = "excluded";
        const settings = givenDataSetExclusion(excludedDataSetId, {
            limitSelectorsToUserOrgUnits: false,
        });
        const { useCase, dataSets } = givenDataSetsForOrgUnits([]);

        await useCase.execute(settings).toPromise();
        verify(dataSets.getAll(deepEqual([excludedDataSetId]))).called();

        await useCase.execute(settings, { name: "Linked" }).toPromise();
        verify(dataSets.getByName("Linked")).called();
    });
});

function givenDataSetExclusion(
    excludedDataSetId: string,
    { limitSelectorsToUserOrgUnits }: { limitSelectorsToUserOrgUnits: boolean }
) {
    const { blacklist } = createSettings();
    return createSettings({
        blacklist: { ...blacklist, dataSetIds: [excludedDataSetId] },
        limitSelectorsToUserOrgUnits,
    });
}

function givenDataSetsForOrgUnits(rootIds: string[]) {
    const dataSets = imock<DataSetRepository>();
    when(dataSets.getAll(anything())).thenReturn(success([]));
    when(dataSets.getAllInOrgUnits(anything(), anything())).thenReturn(success([]));
    when(dataSets.getByName(anything())).thenReturn(success([]));
    const orgUnits = imock<OrgUnitRepository>();
    when(orgUnits.getUserRootIds()).thenReturn(success(rootIds));
    return { useCase: new GetDataSetsUseCase(instance(dataSets), instance(orgUnits)), dataSets };
}
