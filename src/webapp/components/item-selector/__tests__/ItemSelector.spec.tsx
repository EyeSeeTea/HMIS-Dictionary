import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { Id, NamedRef } from "$/domain/entities/Ref";
import { Maybe } from "$/utils/ts-utils";
import { ItemSelector } from "$/webapp/components/item-selector/ItemSelector";

const items: NamedRef[] = [
    { id: "sam", name: "Total admissions of SAM" },
    { id: "mam", name: "Admissions MAM" },
    { id: "cafe", name: "Café clinic" },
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

    it("gives the id of the chosen item, and lists all the items again afterwards", () => {
        const onChange = vi.fn();
        renderSelector({ selectedId: undefined, onChange });
        openList();
        typeInFilter("mam");

        chooseOption("Admissions MAM");
        openList();

        expect(onChange).toHaveBeenCalledWith("mam");
        verifyOptions(["Admissions MAM", "Café clinic", "Total admissions of SAM"]);
    });

    it("closes the list on Escape without choosing, and lists all the items again afterwards", () => {
        const onChange = vi.fn();
        renderSelector({ selectedId: undefined, onChange });
        openList();
        typeInFilter("mam");

        pressInFilter("Escape");

        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        expect(getSelector()).toHaveFocus();
        expect(onChange).not.toHaveBeenCalled();
        openList();
        verifyOptions(["Admissions MAM", "Café clinic", "Total admissions of SAM"]);
    });

    it("ignores Enter when no item matches", () => {
        const errors = collectWindowErrors();
        const onChange = vi.fn();
        renderSelector({ selectedId: undefined, onChange });
        openList();
        typeInFilter("measles");

        pressInFilter("Enter");

        expect(screen.getByText("No match found")).toBeInTheDocument();
        expect(onChange).not.toHaveBeenCalled();
        expect(errors).toEqual([]);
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

function renderSelector(options: { selectedId: Maybe<Id>; onChange?: (id: Maybe<Id>) => void }) {
    render(
        <ItemSelector
            label="Select an item"
            items={items}
            selectedId={options.selectedId}
            onChange={options.onChange ?? vi.fn()}
        />
    );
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

function pressInFilter(key: string) {
    fireEvent.keyDown(screen.getByPlaceholderText("Type to filter"), { key });
}

function chooseOption(name: string) {
    fireEvent.click(screen.getByRole("option", { name }));
}

function verifyOptions(names: string[]) {
    expect(screen.queryAllByRole("option").map(option => option.textContent)).toEqual(names);
}
