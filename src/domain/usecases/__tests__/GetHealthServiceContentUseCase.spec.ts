import { describe, expect, it, vi } from "vitest";
import { HealthService } from "$/domain/entities/HealthService";
import { DossierRepository } from "$/domain/repositories/DossierRepository";
import { GetHealthServiceContentUseCase } from "$/domain/usecases/GetHealthServiceContentUseCase";
import { fake, success } from "./useCaseFixtures";

const healthService = HealthService.create({ id: "hs1", code: "A_B_CD1", name: "Surgery" });

describe("GetHealthServiceContentUseCase", () => {
    it("loads content only for what matches, without the excluded section", async () => {
        const getSections = vi.fn(() =>
            success([
                { id: "s1", name: "Section", dataElements: [] },
                { id: "s2", name: "Comments", dataElements: [] },
            ])
        );
        const getIndicators = vi.fn(() => success([]));
        const value = (text: string) => [{ attributeId: "any", value: text }];
        const repository = fake<DossierRepository>({
            getDataSets: () =>
                success([
                    { id: "ds1", name: "Match", attributeValues: value("DS_CD1") },
                    { id: "ds2", name: "No match", attributeValues: value("DS_CD2") },
                ]),
            getIndicatorGroups: () =>
                success([{ id: "ig1", name: "Match", attributeValues: value("ING_X_CD1") }]),
            getSections,
            getIndicators,
        });

        const content = await new GetHealthServiceContentUseCase(repository)
            .execute(healthService, "Comments")
            .toPromise();

        expect(getSections).toHaveBeenCalledTimes(1);
        expect(getSections).toHaveBeenCalledWith("ds1");
        expect(content.dataSets[0]?.sections.map(section => section.name)).toEqual(["Section"]);
        expect(content.indicatorGroups.map(group => group.id)).toEqual(["ig1"]);
    });
});
