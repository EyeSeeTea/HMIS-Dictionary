import { anything, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createRule, createAction } from "$/domain/entities/__tests__/fixtures";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramRuleVariablesUseCase } from "$/domain/usecases/GetProgramRuleVariablesUseCase";
import { ProgramRuleVariable } from "$/domain/entities/ProgramRule";
import { success, program } from "./useCaseFixtures";

describe("GetProgramRuleVariablesUseCase", () => {
    it("GetProgramRuleVariables fills the associated rules", async () => {
        const variable = ProgramRuleVariable.create({
            name: "var",
            sourceType: "",
            stage: undefined,
            dataElement: undefined,
            attribute: undefined,
            associatedRuleNames: [],
        });
        const rule = createRule({
            name: "Assigns",
            actions: [createAction({ type: "ASSIGN", content: "#{var}" })],
        });
        const repository = givenRuleVariables([variable]);

        const [result] = await new GetProgramRuleVariablesUseCase(repository)
            .execute(program, [rule])
            .toPromise();

        expect(result?.associatedRuleNames).toEqual(["Assigns"]);
    });
});

function givenRuleVariables(values: ProgramRuleVariable[]) {
    const repository = imock<ProgramRepository>();
    when(repository.getRuleVariables(anything())).thenReturn(success(values));
    return instance(repository);
}
