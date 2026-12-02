import { describe, expect, it } from "vitest";
import {
    createIndicator,
    createProgramIndicator,
    createSettings,
} from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { IndicatorRepository } from "$/domain/repositories/IndicatorRepository";
import { GetProgramRelatedIndicatorsUseCase } from "$/domain/usecases/GetProgramRelatedIndicatorsUseCase";
import { fake, success, program } from "./useCaseFixtures";

const settings = createSettings();

const user = createUser();

const context = { user, settings };

const formula = (expression: string) => IndicatorFormula.create({ expression });

describe("GetProgramRelatedIndicatorsUseCase", () => {
    it("GetProgramRelatedIndicators keeps visible ones referencing the program", async () => {
        const indicators = [
            createIndicator({ id: "byProgram", numerator: formula("D{p1.de}") }),
            createIndicator({ id: "byIndicator", denominator: formula("I{pi1}") }),
            createIndicator({ id: "other", numerator: formula("D{p2.de}") }),
        ];
        const repository = fake<IndicatorRepository>({ getForPrograms: () => success(indicators) });

        const result = await new GetProgramRelatedIndicatorsUseCase(repository)
            .execute(program, [createProgramIndicator({ id: "pi1" })], context)
            .toPromise();

        expect(result.map(indicator => indicator.id)).toEqual(["byProgram", "byIndicator"]);
    });
});
