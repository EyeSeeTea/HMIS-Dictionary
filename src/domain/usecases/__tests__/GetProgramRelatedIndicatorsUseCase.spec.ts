import { imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import {
    createIndicator,
    createProgramIndicator,
    createSettings,
} from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { Indicator } from "$/domain/entities/Indicator";
import { IndicatorRepository } from "$/domain/repositories/IndicatorRepository";
import { GetProgramRelatedIndicatorsUseCase } from "$/domain/usecases/GetProgramRelatedIndicatorsUseCase";
import { success, program } from "./useCaseFixtures";

describe("GetProgramRelatedIndicatorsUseCase", () => {
    it("GetProgramRelatedIndicators keeps visible ones referencing the program", async () => {
        const currentProgram = { ...program, id: "p1" };
        const programIndicator = createProgramIndicator({ id: "pi1" });
        const excludedGroup = "excluded";
        const { blacklist } = createSettings();
        const context = {
            user: createUser(),
            settings: createSettings({
                blacklist: { ...blacklist, indicatorGroupIds: [excludedGroup] },
            }),
        };
        const indicators = [
            createIndicator({ id: "byProgram", numerator: formula("D{p1.de}") }),
            createIndicator({ id: "byIndicator", denominator: formula("I{pi1}") }),
            createIndicator({ id: "other", numerator: formula("D{p2.de}") }),
            createIndicator({
                id: "excluded",
                numerator: formula("D{p1.de}"),
                groupIds: [excludedGroup],
            }),
        ];
        const useCase = givenIndicators(indicators);

        const result = await useCase
            .execute(currentProgram, [programIndicator], context)
            .toPromise();

        expect(result.map(indicator => indicator.id)).toEqual(["byProgram", "byIndicator"]);
    });
});

function givenIndicators(values: Indicator[]) {
    const repository = imock<IndicatorRepository>();
    when(repository.getForPrograms()).thenReturn(success(values));
    return new GetProgramRelatedIndicatorsUseCase(instance(repository));
}

const formula = (expression: string) => IndicatorFormula.create({ expression });
