import { imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createRule, createAction } from "$/domain/entities/__tests__/fixtures";
import { Option, OptionSet } from "$/domain/entities/OptionSet";
import { ProgramAttribute } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramAttributesUseCase } from "$/domain/usecases/GetProgramAttributesUseCase";
import { success, program } from "./useCaseFixtures";

const registrationStatus = { id: "tea1", name: "Registration status" };
const notes = { id: "tea2", name: "Notes" };

describe("GetProgramAttributesUseCase", () => {
    it.each([
        { showLegacy: false, optionIds: ["active"] },
        { showLegacy: true, optionIds: ["active", "archived"] },
    ])(
        "returns attribute visibility and options with showLegacy=$showLegacy",
        async ({ showLegacy, optionIds }) => {
            const rules = [
                createRule({
                    name: "Hide registration status",
                    actions: [createAction({ type: "HIDEFIELD", attribute: registrationStatus })],
                }),
            ];

            const useCase = givenRegistrationStatusAndNotes([
                { id: "active", code: "A", name: "Active" },
                { id: "archived", code: "R", name: "Archived" },
            ]);
            const legacyOptionIds = new Set(["archived"]);
            const attributes = await useCase
                .execute(program, rules, { showLegacy, legacyOptionIds })
                .toPromise();

            expect(
                attributes.map(({ id, visibility, optionSet }) => ({
                    id,
                    visibility,
                    optionIds: optionSet?.options.map(option => option.id),
                }))
            ).toEqual([
                {
                    id: "tea1",
                    visibility: [{ type: "HIDEFIELD", ruleName: "Hide registration status" }],
                    optionIds,
                },
                { id: "tea2", visibility: [], optionIds: undefined },
            ]);
        }
    );
});

function givenRegistrationStatusAndNotes(options: Option[]) {
    const attributeFields = {
        shortName: "",
        formName: "",
        description: "",
        valueType: "TEXT",
        aggregationType: "",
        mandatory: true,
        visibility: [],
    };
    const attributes = [
        ProgramAttribute.create({
            ...attributeFields,
            ...registrationStatus,
            optionSet: OptionSet.create({ name: "Registration statuses", options }),
        }),
        ProgramAttribute.create({ ...attributeFields, ...notes, optionSet: undefined }),
    ];
    const repository = imock<ProgramRepository>();
    when(repository.getAttributes(program.id)).thenReturn(success(attributes));
    return new GetProgramAttributesUseCase(instance(repository));
}
