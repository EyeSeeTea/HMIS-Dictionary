import { ExpressionDescriber } from "$/domain/services/ExpressionDescriber";
import { FutureData } from "$/domain/entities/generic/Future";
import { Indicator } from "$/domain/entities/Indicator";
import { Progress } from "$/domain/entities/Shared";

export class DescribeIndicatorsUseCase {
    constructor(private expressionDescriber: ExpressionDescriber) {}

    execute(
        indicators: Indicator[],
        onProgress?: (progress: Progress) => void
    ): FutureData<Indicator[]> {
        const expressions = indicators.flatMap(indicator => [
            indicator.numerator.expression,
            indicator.denominator.expression,
        ]);

        return this.expressionDescriber
            .describe("indicator", expressions, onProgress)
            .map(texts =>
                indicators.map(indicator =>
                    indicator.withTexts(
                        texts.get(indicator.numerator.expression) ?? "",
                        texts.get(indicator.denominator.expression) ?? ""
                    )
                )
            );
    }
}
