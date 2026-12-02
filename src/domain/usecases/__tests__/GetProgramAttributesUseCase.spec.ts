import { imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createOptionSet, createRule, createAction } from "$/domain/entities/__tests__/fixtures";
import { ProgramAttribute } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramAttributesUseCase } from "$/domain/usecases/GetProgramAttributesUseCase";
import { success, program } from "./useCaseFixtures";

describe("GetProgramAttributesUseCase", () => {
    const registrationStatus = { id: "tea1", name: "Registration status" };
    const notes = { id: "tea2", name: "Notes" };

    function givenRegistrationStatusAndNotes() {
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
                optionSet: createOptionSet(),
            }),
            ProgramAttribute.create({ ...attributeFields, ...notes, optionSet: undefined }),
        ];
        const repository = imock<ProgramRepository>();
        when(repository.getAttributes(program.id)).thenReturn(success(attributes));
        return new GetProgramAttributesUseCase(instance(repository));
    }

    it.each([
        { showLegacy: false, optionIds: ["o1"] },
        { showLegacy: true, optionIds: ["o1", "o2"] },
    ])(
        "returns attribute visibility and options with showLegacy=$showLegacy",
        async ({ showLegacy, optionIds }) => {
            const rules = [
                createRule({
                    name: "Hide registration status",
                    actions: [createAction({ type: "HIDEFIELD", attribute: registrationStatus })],
                }),
            ];

            const attributes = await givenRegistrationStatusAndNotes()
                .execute(program, rules, { showLegacy, legacyOptionIds: new Set(["o2"]) })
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
