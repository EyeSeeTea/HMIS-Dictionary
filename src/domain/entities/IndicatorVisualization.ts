import { Struct } from "./generic/Struct";
import { IndicatorFormula } from "./IndicatorFormula";
import { Id, NamedRef } from "./Ref";
import { Maybe } from "$/utils/ts-utils";

export type IndicatorVisualizationAttrs = {
    name: string;
    itemIds: Id[];
    /** The group of all users it is shared with, if the instance has it. */
    allUsersGroupId: Maybe<Id>;
};

export type IndicatorVisualizationSource = NamedRef &
    (
        | { kind: "indicator"; numerator: IndicatorFormula; denominator: IndicatorFormula }
        | { kind: "programIndicator" }
    );

export class IndicatorVisualization extends Struct<IndicatorVisualizationAttrs>() {
    static build(
        source: IndicatorVisualizationSource,
        allUsersGroupId: Maybe<Id>
    ): IndicatorVisualization {
        const formulaIds =
            source.kind === "indicator"
                ? [
                      ...source.numerator.visualizationItemIds(),
                      ...source.denominator.visualizationItemIds(),
                  ]
                : [];

        return IndicatorVisualization.create({
            name: `${source.name} - ${source.id}`,
            itemIds: [...formulaIds, source.id],
            allUsersGroupId: allUsersGroupId,
        });
    }
}
