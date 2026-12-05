import { MemoryRouter } from "react-router-dom";
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { createIndicator } from "$/domain/entities/__tests__/fixtures";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { Future } from "$/domain/entities/generic/Future";
import { Indicator } from "$/domain/entities/Indicator";
import { IndicatorFormula } from "$/domain/entities/IndicatorFormula";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { LayoutSettingsRepository } from "$/domain/repositories/LayoutSettingsRepository";
import { getReactComponent } from "$/utils/tests";
import { IndicatorsPage } from "$/webapp/pages/indicators/IndicatorsPage";

/* Zeta is in the data set DS 1, Alpha in none, and Mid belongs to Program A */
const zetaAlphaAndMid = "#{zeta} + #{alpha} + D{progA.mid}";

describe("Indicators", () => {
    afterEach(() => sessionStorage.clear());

    it("lists what the numerator is made of, sorted by name", async () => {
        await openIndicator({ numerator: zetaAlphaAndMid });

        verifyNumeratorColumn("Name", ["Alpha", "Mid", "Zeta"]);
    });

    it("shows No Value for an aggregate data element in no data set", async () => {
        await openIndicator({ numerator: zetaAlphaAndMid });

        verifyNumeratorColumn("DataSets", ["No Value", "", "DS 1"]);
    });

    it("shows the description of the numerator", async () => {
        await openIndicator({
            numerator: zetaAlphaAndMid,
            numeratorDescription: "Confirmed cases",
        });

        verifyNumeratorText("Confirmed cases");
    });

    it.each([
        { name: "DS 1", screenPath: "/datasets", askedAs: "dataSetName" },
        { name: "Program A", screenPath: "/dossierPrograms", askedAs: "programName" },
    ])("links to $screenPath, asking it to show $name", async ({ name, screenPath, askedAs }) => {
        await openIndicator({ numerator: zetaAlphaAndMid });

        followLink(name);

        verifyLink(name, screenPath);
        verifyNameAskedFor(askedAs, name);
    });

    it("does not show a numerator that is made of nothing", async () => {
        await openIndicator({ numerator: "" });

        verifyNumeratorIsNotShown();
    });

    it("shows only the numerator columns that the layout lets the user see", async () => {
        const layout = givenANumeratorLayoutThatLetsEveryoneSee("name");

        await openIndicator({ numerator: zetaAlphaAndMid, layout, admin: false });

        verifyNumeratorColumnTitles(["Name"]);
    });
});

/* Preconditions */

function givenANumeratorLayoutThatLetsEveryoneSee(columnKey: string): LayoutSettingsRepository {
    const defaults = LayoutSettings.defaults("indicators", undefined);
    const sections = defaults.sections.map(section => ({
        ...section,
        columns: section.columns.map(column =>
            section.key === "numerator" && column.key === columnKey
                ? { ...column, access: "everyone" as const }
                : column
        ),
    }));
    const layout = defaults.update(sections, []);

    return {
        ...getTestRepositories().layoutSettingsRepository,
        get: () => Future.success(layout),
    };
}

type References = { names: Map<string, string>; dataSetNames: Map<string, string[]> };

function givenRepositoriesWith(indicator: Indicator) {
    const names = new Map([
        ["zeta", "Zeta"],
        ["alpha", "Alpha"],
        ["mid", "Mid"],
        ["progA", "Program A"],
    ]);
    const dataSetNames = new Map([["zeta", ["DS 1"]]]);

    return {
        indicatorRepository: {
            ...getTestRepositories().indicatorRepository,
            getForIndicatorsScreen: () => Future.success<Error, Indicator[]>([indicator]),
        },
        formulaRepository: {
            getReferences: () => Future.success<Error, References>({ names, dataSetNames }),
        },
    };
}

/* Rendering and actions */

/** Opens the screen, as an administrator by default, and chooses the only indicator. */
async function openIndicator(options: {
    numerator: string;
    numeratorDescription?: string;
    layout?: LayoutSettingsRepository;
    admin?: boolean;
}) {
    const {
        numerator,
        numeratorDescription = "",
        layout = getTestRepositories().layoutSettingsRepository,
        admin = true,
    } = options;
    const indicator = createIndicator({
        name: "Incidence",
        numerator: IndicatorFormula.create({ expression: numerator }),
        numeratorDescription,
    });
    const compositionRoot = getTestCompositionRoot({
        ...givenRepositoriesWith(indicator),
        layoutSettingsRepository: layout,
    });

    getReactComponent(
        <MemoryRouter>
            <IndicatorsPage />
        </MemoryRouter>,
        {
            compositionRoot,
            currentUser: createUser({
                userGroups: admin ? [{ id: "adminGroupId", name: "Admins" }] : [],
            }),
        }
    );

    await screen.findByRole("option", { name: "Incidence" });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: indicator.id } });
    // The denominator is never empty here
    await screen.findByTestId(numerator ? "section-numerator" : "section-denominator");
}

function followLink(name: string) {
    fireEvent.click(getLink(name));
}

function getLink(name: string) {
    return within(getNumerator()).getByRole("link", { name });
}

function getNumerator() {
    return screen.getByTestId("section-numerator");
}

/* Verifications */

function verifyNumeratorColumnTitles(titles: string[]) {
    expect(getNumeratorColumnTitles()).toEqual(titles);
}

/** The values of a column of the numerator, from top to bottom. */
function verifyNumeratorColumn(title: string, values: string[]) {
    expect(getNumeratorColumnTitles()).toContain(title);
    const index = getNumeratorColumnTitles().indexOf(title);
    const [_titles, ...rows] = within(getNumerator()).getAllByRole("row");
    const shown = rows.map(row => within(row).getAllByRole("cell").at(index)?.textContent);
    expect(shown).toEqual(values);
}

function getNumeratorColumnTitles() {
    return within(getNumerator())
        .queryAllByRole("columnheader")
        .map(header => header.textContent);
}

function verifyNumeratorText(text: string) {
    expect(within(getNumerator()).getByText(text)).toBeInTheDocument();
}

function verifyNumeratorIsNotShown() {
    expect(screen.queryByTestId("section-numerator")).not.toBeInTheDocument();
}

function verifyLink(name: string, path: string) {
    expect(getLink(name)).toHaveAttribute("href", path);
}

/** The next screen reads the name from the session. */
function verifyNameAskedFor(key: string, name: string) {
    expect(sessionStorage.getItem(key)).toBe(name);
}
