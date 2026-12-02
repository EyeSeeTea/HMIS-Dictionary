import { imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createIndicator, createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { DataSet } from "$/domain/entities/DataSet";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { Indicator } from "$/domain/entities/Indicator";
import { IndicatorRepository } from "$/domain/repositories/IndicatorRepository";
import { GetDataSetIndicatorsUseCase } from "$/domain/usecases/GetDataSetIndicatorsUseCase";
import { success } from "./useCaseFixtures";

describe("GetDataSetIndicatorsUseCase", () => {
    it("keeps visible indicators using its elements, with or without category option combo, also outside sections", async () => {
        const excludedGroupId = "group1";
        const context = {
            user: createUser(),
            settings: givenSettingsWithBlacklistedIndicatorGroups([excludedGroupId]),
        };
        const dataSet = givenDataSetWithoutSections({
            dataElementIds: ["outside"],
            assignedIndicatorIds: ["assigned", "assignedHidden"],
        });
        const useCase = givenIndicators([
            indicatorWithFormula("yes", "#{outside.coc}", ["group2"]),
            indicatorWithFormula("bare", "#{outside}"),
            indicatorWithFormula("assigned", "1"),
            indicatorWithFormula("assignedHidden", "1", [excludedGroupId]),
            indicatorWithFormula("hidden", "#{outside.coc}", [excludedGroupId]),
        ]);

        const result = await useCase.execute(dataSet, context).toPromise();

        expect(result.map(indicator => indicator.id)).toEqual(["yes", "bare", "assigned"]);
    });
});

function givenSettingsWithBlacklistedIndicatorGroups(indicatorGroupIds: string[]) {
    const { blacklist } = createSettings();
    return createSettings({ blacklist: { ...blacklist, indicatorGroupIds } });
}

function givenDataSetWithoutSections({
    dataElementIds,
    assignedIndicatorIds,
}: Pick<DataSet, "dataElementIds" | "assignedIndicatorIds">) {
    return DataSet.create({
        id: "ds",
        name: "DS",
        description: "",
        sections: [],
        hasRealSections: false,
        dataElementIds,
        assignedIndicatorIds,
    });
}

function indicatorWithFormula(id: string, expression: string, groupIds: string[] = []) {
    return createIndicator({ id, numerator: IndicatorFormula.create({ expression }), groupIds });
}

function givenIndicators(values: Indicator[]) {
    const repository = imock<IndicatorRepository>();
    when(repository.getForDataSets()).thenReturn(success(values));
    return new GetDataSetIndicatorsUseCase(instance(repository));
}
