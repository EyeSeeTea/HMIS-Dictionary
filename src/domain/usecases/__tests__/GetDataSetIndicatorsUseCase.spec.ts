import { describe, expect, it } from "vitest";
import { createIndicator, createSettings } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { DataSet } from "$/domain/entities/DataSet";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { IndicatorRepository } from "$/domain/repositories/IndicatorRepository";
import { GetDataSetIndicatorsUseCase } from "$/domain/usecases/GetDataSetIndicatorsUseCase";
import { fake, success } from "./useCaseFixtures";

const settings = createSettings();

const user = createUser();

const context = { user, settings };

const formula = (expression: string) => IndicatorFormula.create({ expression });

describe("GetDataSetIndicatorsUseCase", () => {
    it("keeps visible indicators using its elements, with or without category option combo, also outside sections", async () => {
        const dataSet = DataSet.create({
            id: "ds",
            name: "DS",
            description: "",
            sections: [],
            hasRealSections: false,
            dataElementIds: ["outside"],
            assignedIndicatorIds: ["assigned", "assignedHidden"],
        });
        const indicators = [
            createIndicator({ id: "yes", numerator: formula("#{outside.coc}") }),
            createIndicator({ id: "bare", numerator: formula("#{outside}") }),
            createIndicator({ id: "assigned", numerator: formula("1") }),
            createIndicator({
                id: "assignedHidden",
                numerator: formula("1"),
                groupIds: ["blacklistedIg"],
            }),
            createIndicator({
                id: "hidden",
                numerator: formula("#{outside.coc}"),
                groupIds: ["blacklistedIg"],
            }),
        ];
        const repository = fake<IndicatorRepository>({ getForDataSets: () => success(indicators) });

        const result = await new GetDataSetIndicatorsUseCase(repository)
            .execute(dataSet, context)
            .toPromise();

        expect(result.map(indicator => indicator.id)).toEqual(["yes", "bare", "assigned"]);
    });
});
