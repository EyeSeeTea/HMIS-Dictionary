import { anything, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import {
    createSettings,
    createStage,
    createStageDataElement,
    createRule,
    createAction,
} from "$/domain/entities/__tests__/fixtures";
import { ProgramStage } from "$/domain/entities/ProgramStage";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramStagesUseCase } from "$/domain/usecases/GetProgramStagesUseCase";
import { success, program } from "./useCaseFixtures";

const settings = createSettings();

describe("GetProgramStagesUseCase", () => {
    it("GetProgramStages applies the rules, then filters for display", async () => {
        const stage = createStage({
            sections: [
                {
                    id: "section1",
                    name: "S",
                    dataElements: [
                        createStageDataElement({ id: "de1" }),
                        createStageDataElement({ id: "legacy", groupIds: ["legacyDeg"] }),
                    ],
                },
            ],
        });
        const rule = createRule({
            name: "Rule",
            actions: [createAction({ type: "ASSIGN", dataElement: { id: "de1", name: "D" } })],
        });
        const repository = givenStages([stage]);

        const [result] = await new GetProgramStagesUseCase(repository)
            .execute(program, [rule], settings, { showLegacy: false, legacyOptionIds: new Set() })
            .toPromise();
        const elements = result?.sections[0]?.dataElements;

        expect(elements?.map(element => element.id)).toEqual(["de1"]);
        expect(elements?.[0]?.calculation).toEqual({ type: "programRule", ruleNames: ["Rule"] });
    });
});

function givenStages(values: ProgramStage[]) {
    const repository = imock<ProgramRepository>();
    when(repository.getStages(anything())).thenReturn(success(values));
    return instance(repository);
}
