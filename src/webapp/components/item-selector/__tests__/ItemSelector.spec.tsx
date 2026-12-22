import { anything, fnmock, instance, verify } from "@johanblumenberg/ts-mockito";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, onTestFinished } from "vitest";
import { Id, NamedRef } from "$/domain/entities/Ref";
import { Maybe } from "$/utils/ts-utils";
import { ItemSelector } from "$/webapp/components/item-selector/ItemSelector";

const items: NamedRef[] = [
    { id: "sam", name: "Total admissions of SAM" },
    { id: "mam", name: "Admissions MAM" },
    { id: "cafe", name: "Café clinic" },
];

/** Names that start with the same word, so typing more keeps the same first item. */
const alphaItems: NamedRef[] = [
    ...[1, 2, 3, 4, 5].map(n => ({ id: `alpha${n}`, name: `Alpha ${n}` })),
    { id: "other", name: "Other" },
];

describe("ItemSelector", () => {
    it("lists the items by name, with the label until one is chosen", () => {
        renderSelector({ selectedId: undefined });

        expect(getSelector()).toHaveTextContent("Select an item");
        openList();

        verifyOptions(["Admissions MAM", "Café clinic", "Total admissions of SAM"]);
    });

    it("finds the items with all the words typed, in any order, not case-sensitive", () => {
        renderSelector({ selectedId: undefined });
        openList();

        typeInFilter("sam ADMISSIONS");

        verifyOptions(["Total admissions of SAM"]);
    });

    it("finds names with accents without typing them", () => {
        renderSelector({ selectedId: undefined });
        openList();

        typeInFilter("cafe");

        verifyOptions(["Café clinic"]);
    });

    it("tells when no item matches", () => {
        renderSelector({ selectedId: undefined });
        openList();

        typeInFilter("measles");

        verifyOptions([]);
        expect(screen.getByText("No match found")).toBeInTheDocument();
    });

    it("gives the id of the chosen item", () => {
        const { onChange } = renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("mam");

        chooseOption("Admissions MAM");

        verifyChosen(onChange, "mam");
    });

    it("lists all the items again after choosing one", () => {
        renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("mam");
        chooseOption("Admissions MAM");

        openList();

        verifyOptions(["Admissions MAM", "Café clinic", "Total admissions of SAM"]);
    });

    it("closes the list on Escape without choosing", () => {
        const { onChange } = renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("mam");

        pressInFilter("Escape");

        verifyListClosed();
        expect(getSelector()).toHaveFocus();
        verifyNothingChosen(onChange);
    });

    it("lists all the items again after closing with Escape", () => {
        renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("mam");
        pressInFilter("Escape");

        openList();

        verifyOptions(["Admissions MAM", "Café clinic", "Total admissions of SAM"]);
    });

    it("ignores Enter when no item matches", () => {
        const errors = collectWindowErrors();
        const { onChange } = renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("measles");

        pressInFilter("Enter");

        expect(screen.getByText("No match found")).toBeInTheDocument();
        verifyNothingChosen(onChange);
        expect(errors).toEqual([]);
    });

    it("ignores Alt+ArrowDown when no item matches", () => {
        const errors = collectWindowErrors();
        renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("measles");

        pressInFilter("ArrowDown", { altKey: true });

        expect(screen.getByText("No match found")).toBeInTheDocument();
        expect(errors).toEqual([]);
    });

    it("ignores Enter when typing leaves the highlighted item out of the list", () => {
        const errors = collectWindowErrors();
        const { onChange } = renderSelector({ selectedId: undefined, items: alphaItems });
        openList();
        typeInFilter("alpha");
        highlightOption(5);
        typeInFilter("alpha 1");

        pressInFilter("Enter");

        verifyOptions(["Alpha 1"]);
        verifyNothingChosen(onChange);
        expect(errors).toEqual([]);
    });

    it("opens with Enter after being closed with a filter that matches nothing", async () => {
        renderSelector({ selectedId: undefined });
        openList();
        typeInFilter("measles");
        await closeList();

        pressOnSelector("Enter");

        expect(await screen.findByText("No match found")).toBeInTheDocument();
    });

    it("shows the name of the selected item", () => {
        renderSelector({ selectedId: "cafe" });

        expect(getSelector()).toHaveTextContent("Café clinic");
    });

    it("shows the label when the selected item is no longer in the list", () => {
        renderSelector({ selectedId: "removed" });

        expect(getSelector()).toHaveTextContent("Select an item");
    });
});

function renderSelector(options: { selectedId: Maybe<Id>; items?: NamedRef[] }) {
    const onChange = fnmock<(id: Maybe<Id>) => void>();
    render(
        <ItemSelector
            label="Select an item"
            items={options.items ?? items}
            selectedId={options.selectedId}
            onChange={instance(onChange)}
        />
    );

    return { onChange };
}

/** Errors in event handlers do not reach the test: React reports them to the window. */
function collectWindowErrors(): string[] {
    const errors: string[] = [];
    const collect = (event: ErrorEvent) => errors.push(event.message);
    window.addEventListener("error", collect);
    onTestFinished(() => window.removeEventListener("error", collect));
    return errors;
}

function getSelector() {
    return screen.getByRole("combobox", { name: "Select an item" });
}

function openList() {
    fireEvent.click(getSelector());
}

function typeInFilter(text: string) {
    fireEvent.change(screen.getByPlaceholderText("Type to filter"), { target: { value: text } });
}

function pressInFilter(key: string, modifiers: { altKey?: boolean } = {}) {
    fireEvent.keyDown(screen.getByPlaceholderText("Type to filter"), { key, ...modifiers });
}

function pressOnSelector(key: string) {
    fireEvent.keyDown(getSelector(), { key });
}

/** With the arrow keys, from the first option, which starts highlighted. */
function highlightOption(position: number) {
    for (let i = 1; i < position; i++) pressInFilter("ArrowDown");
}

/** With Tab, which closes it without choosing, and keeps the filter. */
async function closeList() {
    pressInFilter("Tab");
    await waitFor(() => verifyListClosed());
}

function chooseOption(name: string) {
    fireEvent.click(screen.getByRole("option", { name }));
}

function verifyChosen(onChange: (id: Maybe<Id>) => void, id: Id) {
    verify(onChange(id)).once();
}

function verifyNothingChosen(onChange: (id: Maybe<Id>) => void) {
    verify(onChange(anything())).never();
}

function verifyListClosed() {
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
}

function verifyOptions(names: string[]) {
    expect(screen.queryAllByRole("option").map(option => option.textContent)).toEqual(names);
}
