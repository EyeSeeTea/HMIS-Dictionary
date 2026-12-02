import { describe, expect, it, vi } from "vitest";
import {
    createIndicator,
    createProgramIndicator,
    createStage,
    createOptionSet,
    createStageDataElement,
} from "$/domain/entities/__tests__/fixtures";
import { ExpressionDescription } from "$/domain/entities/ExpressionDescription";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { ProgramExpression } from "$/domain/entities/ProgramExpression";
import { ExpressionRepository } from "$/domain/repositories/ExpressionRepository";
import { ExpressionDescriber } from "$/domain/services/ExpressionDescriber";
import { DescribeExpressionsUseCase } from "$/domain/usecases/DescribeExpressionsUseCase";
import { DescribeIndicatorsUseCase } from "$/domain/usecases/DescribeIndicatorsUseCase";
import { DescribeProgramIndicatorsUseCase } from "$/domain/usecases/DescribeProgramIndicatorsUseCase";
import { fake, success } from "./useCaseFixtures";

const formula = (expression: string) => IndicatorFormula.create({ expression });

const describing = () => {
    const describe = vi.fn((_kind: string, expression: string) =>
        success(
            ExpressionDescription.create({ result: { ok: true, text: `text of ${expression}` } })
        )
    );
    return { describe, repository: fake<ExpressionRepository>({ describe }) };
};

describe("DescribeExpressionsUseCase", () => {
    it("makes one request per unique expression, and reports progress", async () => {
        const { describe: describeFn, repository } = describing();
        const onProgress = vi.fn();

        const texts = await new DescribeExpressionsUseCase(new ExpressionDescriber(repository))
            .execute("indicator", ["a", "b", "a", ""], onProgress)
            .toPromise();

        expect(describeFn).toHaveBeenCalledTimes(2);
        expect(texts.get("a")).toBe("text of a");
        expect(texts.get("b")).toBe("text of b");
        expect(onProgress).toHaveBeenLastCalledWith({ current: 2, total: 2 });
    });
});

describe("DescribeIndicatorsUseCase", () => {
    it("fills the texts", async () => {
        const { repository } = describing();
        const useCase = new DescribeIndicatorsUseCase(new ExpressionDescriber(repository));
        const indicator = createIndicator({
            numerator: formula("#{a}"),
            denominator: formula("2"),
        });

        const [result] = await useCase.execute([indicator]).toPromise();

        expect(result?.numeratorText).toBe("text of #{a}");
        expect(result?.denominatorText).toBe("text of 2");
        expect(result?.numerator.expression).toBe("#{a}");
    });
});

describe("DescribeProgramIndicatorsUseCase", () => {
    it("rewrites filters with the given stages before describing them", async () => {
        const { describe: describeFn, repository } = describing();
        const useCase = new DescribeProgramIndicatorsUseCase(new ExpressionDescriber(repository));
        const stage = createStage({
            id: "aaaaaaaaaaa",
            sections: [
                {
                    id: "s",
                    name: "S",
                    dataElements: [createStageDataElement({ optionSet: createOptionSet() })],
                },
            ],
        });
        const programIndicator = createProgramIndicator({
            expression: ProgramExpression.create({ expression: "1" }),
            filter: ProgramExpression.create({ expression: "#{aaaaaaaaaaa.de1} == '1'" }),
        });

        const [result] = await useCase.execute([programIndicator], [stage]).toPromise();

        expect(describeFn).toHaveBeenCalledWith(
            "programIndicatorFilter",
            "#{aaaaaaaaaaa.de1} == 'Yes'"
        );
        expect(result?.filterText).toBe("text of #{aaaaaaaaaaa.de1} == 'Yes'");
        expect(result?.expressionText).toBe("text of 1");
    });

    it("shows the name of the stage in a filter of the stage, not its id", async () => {
        const useCase = new DescribeProgramIndicatorsUseCase(
            new ExpressionDescriber({
                describe: () =>
                    success(
                        ExpressionDescription.create({
                            result: {
                                ok: true,
                                text: "Program stage id =='aaaaaaaaaaa'  && x == 'bbbbbbbbbbb'",
                            },
                        })
                    ),
            } as ExpressionRepository)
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
