import { ExpressionKind } from "$/domain/entities/ExpressionDescription";
import { FutureData } from "$/domain/entities/generic/Future";
import { Progress } from "$/domain/entities/Shared";
import { ExpressionDescriber } from "$/domain/services/ExpressionDescriber";

export class DescribeExpressionsUseCase {
    constructor(private expressionDescriber: ExpressionDescriber) {}

    execute(
        kind: ExpressionKind,
        expressions: string[],
        onProgress?: (progress: Progress) => void
    ): FutureData<Map<string, string>> {
        return this.expressionDescriber.describe(kind, expressions, onProgress);
    }
}
