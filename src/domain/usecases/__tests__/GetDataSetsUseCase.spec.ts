import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { DataSetRepository } from "$/domain/repositories/DataSetRepository";
import { GetDataSetsUseCase } from "$/domain/usecases/GetDataSetsUseCase";
import { OrgUnitRepository } from "$/domain/repositories/OrgUnitRepository";
import { fake, success } from "./useCaseFixtures";

const settings = createSettings();

describe("GetDataSetsUseCase", () => {
    it("limits the list to the org units of the user only when the setting is on", async () => {
        const getAll = vi.fn(() => success([]));
        const getAllInOrgUnits = vi.fn(() => success([]));
        const useCase = new GetDataSetsUseCase(
            fake<DataSetRepository>({ getAll, getAllInOrgUnits }),
            fake<OrgUnitRepository>({ getUserRootIds: () => success(["root"]) })
        );

        await useCase.execute(createSettings({ limitSelectorsToUserOrgUnits: true })).toPromise();

        expect(getAllInOrgUnits).toHaveBeenCalledWith(["blacklistedDs"], ["root"]);
        expect(getAll).not.toHaveBeenCalled();
    });

    it("excludes blacklisted data sets, unless linked by name", async () => {
        const getAll = vi.fn(() => success([]));
        const getByName = vi.fn(() => success([]));
        const useCase = new GetDataSetsUseCase(
            fake<DataSetRepository>({ getAll, getByName }),
            fake<OrgUnitRepository>({})
        );

        await useCase.execute(settings).toPromise();
        expect(getAll).toHaveBeenCalledWith(["blacklistedDs"]);

        await useCase.execute(settings, { name: "Linked" }).toPromise();
        expect(getByName).toHaveBeenCalledWith("Linked");
    });
});
