import React from "react";
import { SimpleSingleSelect } from "@dhis2/ui";
import { Id, NamedRef } from "$/domain/entities/Ref";
import i18n from "$/utils/i18n";
import { hasAllWords, searchableText } from "$/utils/search-text";
import { Maybe } from "$/utils/ts-utils";
import css from "./ItemSelector.module.css";
import { compareNames } from "$/webapp/utils/compare";

export type ItemSelectorProps = {
    /** The placeholder, for example "Select a Data Set". */
    label: string;
    items: NamedRef[];
    selectedId: Maybe<Id>;
    onChange: (id: Maybe<Id>) => void;
    /** "N items" text, already translated by the page. */
    counterText?: string;
    loading?: boolean;
    children?: React.ReactNode;
};

type Option = { value: Id; label: string };

const labelId = "item-selector-label";

/**
 * A list sorted by name, with a counter. Typing finds the items with all the words typed, in any
 * order, as Search does. Used by every module but Search.
 */
export const ItemSelector: React.FC<ItemSelectorProps> = React.memo(props => {
    const { label, items, selectedId, onChange, counterText, loading, children } = props;
    const [filter, setFilter] = React.useState("");

    const options = React.useMemo(
        () =>
            [...items]
                .sort((a, b) => compareNames(a.name, b.name))
                .map(item => ({
                    option: { value: item.id, label: item.name },
                    text: searchableText(item.name),
                })),
        [items]
    );

    const shown = React.useMemo(
        () => options.filter(({ text }) => hasAllWords(text, filter)).map(({ option }) => option),
        [options, filter]
    );

    const selected = options.find(({ option }) => option.value === selectedId)?.option;

    const select = (option: Option | string) => {
        setFilter("");
        onChange((typeof option === "string" ? option : option.value) || undefined);
    };

    // The DHIS2 select chooses the highlighted item on Escape, and fails on Escape and Enter when no
    // item matches. So Escape closes the list here, by mounting the select again, with the focus.
    const [closings, setClosings] = React.useState(0);
    const handleKeys = (event: React.KeyboardEvent) => {
        if (event.key === "Escape") {
            event.stopPropagation();
            setFilter("");
            setClosings(count => count + 1);
        } else if (event.key === "Enter" && shown.length === 0) {
            event.stopPropagation();
        }
    };

    return (
        <div className={`${css.selector} no-print`} data-test="item-selector">
            <span id={labelId} hidden>
                {label}
            </span>
            <div className={css.select} onKeyDownCapture={handleKeys}>
                <SimpleSingleSelect
                    key={closings}
                    autoFocus={closings > 0}
                    name="item-selector"
                    labelledBy={labelId}
                    placeholder={label}
                    options={shown}
                    selected={selected}
                    onChange={select}
                    filterable
                    filterValue={filter}
                    onFilterChange={setFilter}
                    filterPlaceholder={i18n.t("Type to filter")}
                    noMatchText={i18n.t("No match found")}
                    loading={loading}
                />
            </div>

            {counterText && <span className={css.counter}>{counterText}</span>}
            {children && <div className={css.extra}>{children}</div>}
        </div>
    );
});
