import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, RenderResult, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { layoutDefaults } from "$/domain/entities/layoutDefaults";
import { Future } from "$/domain/entities/generic/Future";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { SearchDataElementSource } from "$/domain/entities/SearchCatalog";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { SearchRepository } from "$/domain/repositories/SearchRepository";
import { getReactComponent } from "$/utils/tests";
import { HighlightedText } from "$/webapp/pages/search/HighlightedText";
import { searchColumnDefs } from "$/webapp/pages/search/searchColumns";
import { SearchPage } from "$/webapp/pages/search/SearchPage";
import { columnTexts } from "$/webapp/pages/search/searchTexts";

describe("Search", () => {
    it("shows type, name, short name, description and service name by default", async () => {
        renderSearch();

        await verifyTableColumns(["Type", "Name", "Short Name", "Description", "Service Name"]);
    });

    it("offers a user only the columns that the layout lets them see", async () => {
        // Codes stay for administrators only, as in the default layout
        const layout = givenASearchLayoutThatLetsEveryoneSee("id");
        renderSearch({ layout });

        await showAdvancedColumns();

        verifyColumnsAreOffered(["ID", "Group ID", "Service ID"]);
        verifyColumnsAreNotOffered(["Code", "Group Code", "Service Code"]);
    });

    it("hides the columns of a section that the layout hides", async () => {
        renderSearch({ layout: givenASearchLayoutThatHides("objectsDescriptions") });

        await verifyTableColumns(["Type", "Name", "Short Name", "Service Name"]);
        showColumns();
        verifyColumnsAreOffered(["Name"]);
        verifyColumnsAreNotOffered(["Description"]);
    });

    it("shows no columns until the permissions are loaded", async () => {
        renderSearch({ layout: givenPermissionsStillLoading() });

        await waitForTable();

        verifyNoTableColumns();
    });

    it("shows only the results that match what is typed", async () => {
        renderSearch({ results: givenDataElements(["Malaria cases", "Cholera cases"]) });
        await waitForResults();

        searchFor("cholera");

        verifyResults(["Cholera cases"]);
    });

    it("offers to clear the filters only when there are some", async () => {
        renderSearch({ results: givenDataElements(["Malaria cases"]) });
        await waitForResults();
        verifyClearingIsNotOffered();

        filterByName("malaria");

        verifyClearingIsOffered();
    });

    it("clears both the search and the column filters", async () => {
        renderSearch({ results: givenDataElements(["Malaria cases", "Cholera deaths"]) });
        await waitForResults();
        searchFor("cholera");
        filterByName("deaths");

        clearFilters();

        verifyFiltersAreEmpty();
        verifyResults(["Malaria cases", "Cholera deaths"]);
    });
});

describe("Search highlighting", () => {
    it("highlights every occurrence of a term, ignoring case", () => {
        const view = renderText("Malaria and malaria", ["MALARIA"]);

        verifyHighlighted(["Malaria", "malaria"]);
        verifyShownText(view, "Malaria and malaria");
    });

    it("takes a term as literal text, not as a pattern", () => {
        const view = renderText("a.b axb", ["a.b"]);

        verifyHighlighted(["a.b"]);
        verifyShownText(view, "a.b axb");
    });

    it("finds terms without their accents, and keeps the accents of the text", () => {
        const view = renderText("Café frío", ["cafe", "FRIO"]);

        verifyHighlighted(["Café", "frío"]);
        verifyShownText(view, "Café frío");
    });

    it("ignores the accents of a term", () => {
        renderText("Malaria", ["Malária"]);

        verifyHighlighted(["Malaria"]);
    });

    it.each([
        ["without terms", []],
        ["with an empty term", [""]],
    ])("highlights nothing %s", (_case, terms) => {
        const view = renderText("text", terms);

        verifyHighlighted([]);
        verifyShownText(view, "text");
    });
});

describe("Search columns and layout settings", () => {
    it("have the same columns, so each one of the table can be configured", () => {
        expect(getTableColumnKeys()).toEqual(getLayoutColumnKeys());
    });

    it("give every column a title and a help text", () => {
        expect(getColumnsWithoutTexts()).toEqual([]);
    });
});

/* Preconditions */

function givenDataElements(names: string[]): SearchRepository {
    const dataElements = names.map(
        (name): SearchDataElementSource => ({
            id: name,
            name,
            domain: "aggregate",
            code: "",
            shortName: "",
            formName: "",
            description: "",
            attributeValues: [],
            groupIds: [],
            groupNames: [],
            dataSets: [],
        })
    );

    return {
        ...getTestRepositories().searchRepository,
        getDataElements: () => Future.success(dataElements),
    };
}

/** In every section of the layout, the column with this key is for everyone. */
function givenASearchLayoutThatLetsEveryoneSee(columnKey: string): LayoutSettingsRepository {
    const defaults = LayoutSettings.defaults("search", undefined);
    const sections = defaults.sections.map(section => ({
        ...section,
        columns: section.columns.map(column =>
            column.key === columnKey ? { ...column, access: "everyone" as const } : column
        ),
    }));
    return givenALayout(defaults.update(sections, []));
}

/** The default layout, with a section that nobody sees. */
function givenASearchLayoutThatHides(sectionKey: string): LayoutSettingsRepository {
    const defaults = LayoutSettings.defaults("search", undefined);
    const sections = defaults.sections.map(section =>
        section.key === sectionKey ? { ...section, access: "nobody" as const } : section
    );
    return givenALayout(defaults.update(sections, []));
}

function givenALayout(layout: LayoutSettings): LayoutSettingsRepository {
    return {
        ...getTestRepositories().layoutSettingsRepository,
        get: () => Future.success(layout),
    };
}

/** The layout settings are asked for, and never arrive. */
function givenPermissionsStillLoading(): LayoutSettingsRepository {
    return {
        ...getTestRepositories().layoutSettingsRepository,
        get: () => Future.fromComputation(() => () => {}),
    };
}

/* Rendering and actions */

/** Renders the screen for a user who is not an administrator. */
function renderSearch(
    options: { results?: SearchRepository; layout?: LayoutSettingsRepository } = {}
) {
    const { searchRepository, layoutSettingsRepository } = getTestRepositories();
    const compositionRoot = getTestCompositionRoot({
        searchRepository: options.results ?? searchRepository,
        layoutSettingsRepository: options.layout ?? layoutSettingsRepository,
    });

    getReactComponent(
        <MemoryRouter>
            <SearchPage />
        </MemoryRouter>,
        { compositionRoot }
    );
}

function renderText(text: string, terms: string[]) {
    return render(<HighlightedText text={text} terms={terms} />);
}

function showColumns() {
    fireEvent.click(screen.getByRole("button", { name: /Manage Columns/ }));
}

async function showAdvancedColumns() {
    showColumns();
    fireEvent.click(await screen.findByRole("link", { name: "Show / Hide advanced columns" }));
}

async function waitForResults() {
    await screen.findByTestId("column-object_name");
}

async function waitForTable() {
    await screen.findByTestId("data-table");
}

function searchFor(term: string) {
    fireEvent.change(getSearchInput(), { target: { value: term } });
}

function filterByName(term: string) {
    fireEvent.change(getNameFilterInput(), { target: { value: term } });
}

function clearFilters() {
    fireEvent.click(getClearButton());
}

function getSearchInput() {
    return screen.getByPlaceholderText("Type here...");
}

function getNameFilterInput() {
    return within(screen.getByTestId("filter-object_name")).getByRole("textbox");
}

function getClearButton() {
    return screen.getByRole("button", { name: "Clear filters" });
}

/* Verifications */

async function verifyTableColumns(titles: string[]) {
    await waitForResults();
    const headers = screen.getAllByTestId(/^column-/).map(header => header.textContent);
    expect(headers).toEqual(titles);
}

function verifyNoTableColumns() {
    expect(screen.queryAllByTestId(/^column-/)).toEqual([]);
}

function verifyColumnsAreOffered(titles: string[]) {
    titles.forEach(title => expect(queryColumnCheckbox(title)).toBeInTheDocument());
}

function verifyColumnsAreNotOffered(titles: string[]) {
    titles.forEach(title => expect(queryColumnCheckbox(title)).not.toBeInTheDocument());
}

/** The name of a checkbox of the column selector starts with the title of its column. */
function queryColumnCheckbox(title: string) {
    return screen.queryByRole("checkbox", { name: new RegExp(`^${title}`) });
}

/** The names in the results, from top to bottom. */
function verifyResults(names: string[]) {
    const [_titles, _filters, ...resultRows] = screen.getAllByRole("row");
    const shown = resultRows.map(row => within(row).getAllByRole("cell").at(1)?.textContent);
    expect(shown).toEqual(names);
}

function verifyClearingIsOffered() {
    expect(getClearButton()).toBeEnabled();
}

function verifyClearingIsNotOffered() {
    expect(getClearButton()).toBeDisabled();
}

function verifyFiltersAreEmpty() {
    expect(getSearchInput()).toHaveValue("");
    expect(getNameFilterInput()).toHaveValue("");
}

function verifyShownText(view: RenderResult, text: string) {
    expect(view.container.textContent).toBe(text);
}

function verifyHighlighted(texts: string[]) {
    const marks = screen.queryAllByText((_content, element) => element?.tagName === "MARK");
    expect(marks.map(mark => mark.textContent)).toEqual(texts);
}

/* The columns of the table and of the layout settings, as "section.column" */

function getTableColumnKeys() {
    return searchColumnDefs.map(column => `${column.section}.${column.layoutColumn}`).sort();
}

function getLayoutColumnKeys() {
    return layoutDefaults.search
        .flatMap(section => section.columns.map(column => `${section.key}.${column.key}`))
        .sort();
}

function getColumnsWithoutTexts() {
    return searchColumnDefs
        .map(column => column.key)
        .filter(key => !columnTexts[key].title() || !columnTexts[key].help());
}
