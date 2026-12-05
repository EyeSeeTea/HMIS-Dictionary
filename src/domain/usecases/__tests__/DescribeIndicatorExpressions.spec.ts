import {
    anything,
    capture,
    fnmock,
    imock,
    instance,
    verify,
    when,
} from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import {
    createIndicator,
    createProgramIndicator,
    createStage,
    createStageDataElement,
} from "$/domain/entities/__tests__/fixtures";
import { Progress } from "$/domain/entities/Shared";
import { ExpressionDescription } from "$/domain/entities/ExpressionDescription";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { OptionSet } from "$/domain/entities/OptionSet";
import { ProgramExpression } from "$/domain/entities/ProgramExpression";
import { ExpressionRepository } from "$/domain/repositories/ExpressionRepository";
import { ExpressionDescriber } from "$/domain/services/ExpressionDescriber";
import { DescribeExpressionsUseCase } from "$/domain/usecases/DescribeExpressionsUseCase";
import { DescribeIndicatorsUseCase } from "$/domain/usecases/DescribeIndicatorsUseCase";
import { DescribeProgramIndicatorsUseCase } from "$/domain/usecases/DescribeProgramIndicatorsUseCase";
import { success } from "./useCaseFixtures";

describe("DescribeExpressionsUseCase", () => {
    it("makes one request per unique expression, and reports progress", async () => {
        const repository = givenExpressionDescriptions({ a: "First text", b: "Second text" });
        const onProgress = fnmock<(progress: Progress) => void>();

        const texts = await new DescribeExpressionsUseCase(
            new ExpressionDescriber(instance(repository))
        )
            .execute("indicator", ["a", "b", "a", ""], instance(onProgress))
            .toPromise();

        verify(repository.describe(anything(), anything())).twice();
        expect(texts.get("a")).toBe("First text");
        expect(texts.get("b")).toBe("Second text");
        expect(capture(onProgress).last()[0]).toEqual({ current: 2, total: 2 });
    });
});

describe("DescribeIndicatorsUseCase", () => {
    it("fills the texts", async () => {
        const repository = givenExpressionDescriptions({ "#{a}": "Cases", "2": "Two" });
        const useCase = new DescribeIndicatorsUseCase(
            new ExpressionDescriber(instance(repository))
        );
        const indicator = createIndicator({
            numerator: formula("#{a}"),
            denominator: formula("2"),
        });

        const [result] = await useCase.execute([indicator]).toPromise();

        expect(result?.numeratorText).toBe("Cases");
        expect(result?.denominatorText).toBe("Two");
        expect(result?.numerator.expression).toBe("#{a}");
    });
});

describe("DescribeProgramIndicatorsUseCase", () => {
    it("rewrites filters with the given stages before describing them", async () => {
        const repository = givenExpressionDescriptions({
            "1": "One",
            "#{aaaaaaaaaaa.de1} == 'Yes'": "Eligible",
        });
        const useCase = new DescribeProgramIndicatorsUseCase(
            new ExpressionDescriber(instance(repository))
        );
        const stage = createStage({
            id: "aaaaaaaaaaa",
            sections: [
                {
                    id: "s",
                    name: "S",
                    dataElements: [
                        createStageDataElement({
                            id: "de1",
                            optionSet: OptionSet.create({
                                name: "Eligibility",
                                options: [{ id: "yes", code: "1", name: "Yes" }],
                            }),
                        }),
                    ],
                },
            ],
        });
        const programIndicator = createProgramIndicator({
            expression: ProgramExpression.create({ expression: "1" }),
            filter: ProgramExpression.create({ expression: "#{aaaaaaaaaaa.de1} == '1'" }),
        });

        const [result] = await useCase.execute([programIndicator], [stage]).toPromise();

        verify(
            repository.describe("programIndicatorFilter", "#{aaaaaaaaaaa.de1} == 'Yes'")
        ).called();
        expect(result?.filterText).toBe("Eligible");
        expect(result?.expressionText).toBe("One");
    });

    it("shows the name of the stage in a filter of the stage, not its id", async () => {
        const useCase = new DescribeProgramIndicatorsUseCase(
            new ExpressionDescriber(
                givenDescriptionText("Program stage id =='aaaaaaaaaaa'  && x == 'bbbbbbbbbbb'")
            )
        );
        const stage = createStage({ id: "aaaaaaaaaaa", name: "Consultation" });
        const programIndicator = createProgramIndicator({
            expression: ProgramExpression.create({ expression: "1" }),
            filter: ProgramExpression.create({
                expression: "V{program_stage_id} == 'aaaaaaaaaaa'",
            }),
        });

        const [result] = await useCase.execute([programIndicator], [stage]).toPromise();

        expect(result?.filterText).toBe("Program stage == 'Consultation'  && x == 'bbbbbbbbbbb'");
    });
});

function givenDescriptionText(text: string) {
    const repository = imock<ExpressionRepository>();
    when(repository.describe(anything(), anything())).thenReturn(
        success(ExpressionDescription.create({ result: { ok: true, text } }))
    );
    return instance(repository);
}

function givenExpressionDescriptions(descriptions: Record<string, string>) {
    const repository = imock<ExpressionRepository>();
    for (const [expression, text] of Object.entries(descriptions)) {
        when(repository.describe(anything(), expression)).thenReturn(
            success(ExpressionDescription.create({ result: { ok: true, text } }))
        );
    }
    return repository;
}

const formula = (expression: string) => IndicatorFormula.create({ expression });
