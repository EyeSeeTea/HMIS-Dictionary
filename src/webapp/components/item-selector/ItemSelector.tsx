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
const name = "item-selector";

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

    // Keys pressed in the filter, so with the list open, that the DHIS2 select gets wrong:
    // - Escape chooses the highlighted item. Here it closes the list, by mounting the select again,
    //   with the focus.
    // - Enter and Alt+Arrow read the highlighted item, and fail when there is none: when nothing
    //   matches, or when typing keeps the same first item, as the highlight then stays where it was,
    //   maybe past the end of the list. Here they do nothing then.
    const [closings, setClosings] = React.useState(0);
    const handleKeys = (event: React.KeyboardEvent) => {
        if (!(event.target instanceof HTMLInputElement)) return;

        if (event.key === "Escape") {
            event.stopPropagation();
            setFilter("");
            setClosings(count => count + 1);
        } else if (readsHighlightedOption(event) && !hasHighlightedOption()) {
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
                    name={name}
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

function readsHighlightedOption(event: React.KeyboardEvent): boolean {
    const arrow = event.key === "ArrowUp" || event.key === "ArrowDown";
    return event.key === "Enter" || (event.altKey && arrow);
}

function hasHighlightedOption(): boolean {
    const list = document.getElementById(`${name}-listbox`);
    return Boolean(list?.querySelector('[role="option"][aria-selected="true"]'));
}
