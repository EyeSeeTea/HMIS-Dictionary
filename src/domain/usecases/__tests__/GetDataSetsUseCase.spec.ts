import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { DataSetRepository } from "$/domain/repositories/DataSetRepository";
import { GetDataSetsUseCase } from "$/domain/usecases/GetDataSetsUseCase";
import { OrgUnitRepository } from "$/domain/repositories/OrgUnitRepository";
import { success } from "./useCaseFixtures";

const settings = createSettings();

describe("GetDataSetsUseCase", () => {
    it("limits the list to the org units of the user only when the setting is on", async () => {
        const { useCase, dataSets } = givenDataSetsForOrgUnits(["root"]);

        await useCase.execute(createSettings({ limitSelectorsToUserOrgUnits: true })).toPromise();

        verify(
            dataSets.getAllInOrgUnits(deepEqual(["blacklistedDs"]), deepEqual(["root"]))
        ).called();
        verify(dataSets.getAll(anything())).never();
    });

    it("excludes blacklisted data sets, unless linked by name", async () => {
        const { useCase, dataSets } = givenDataSetsForOrgUnits([]);

        await useCase.execute(settings).toPromise();
        verify(dataSets.getAll(deepEqual(["blacklistedDs"]))).called();

        await useCase.execute(settings, { name: "Linked" }).toPromise();
        verify(dataSets.getByName("Linked")).called();
    });
});

function givenDataSetsForOrgUnits(rootIds: string[]) {
    const dataSets = imock<DataSetRepository>();
    when(dataSets.getAll(anything())).thenReturn(success([]));
    when(dataSets.getAllInOrgUnits(anything(), anything())).thenReturn(success([]));
    when(dataSets.getByName(anything())).thenReturn(success([]));
    const orgUnits = imock<OrgUnitRepository>();
    when(orgUnits.getUserRootIds()).thenReturn(success(rootIds));
    return { useCase: new GetDataSetsUseCase(instance(dataSets), instance(orgUnits)), dataSets };
}
