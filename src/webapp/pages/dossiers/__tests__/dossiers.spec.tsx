import { anything, capture, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";
import { Future } from "$/domain/entities/generic/Future";
import { HealthService } from "$/domain/entities/HealthService";
import {
    HealthServiceTranslations,
    Translation,
} from "$/domain/entities/HealthServiceTranslations";
import { Locale } from "$/domain/entities/Shared";
import { User } from "$/domain/entities/User";
import { createUser } from "$/domain/entities/__tests__/userFixtures";
import { HealthServiceTextRepository } from "$/domain/repositories/HealthServiceTextRepository";
import { getReactComponent } from "$/utils/tests";
import { toSupportedLocale } from "$/webapp/utils/locale";
import { DossierEditor } from "$/webapp/pages/dossiers/DossierEditor";
import { DossierReader } from "$/webapp/pages/dossiers/DossierReader";
import { DossiersPage } from "$/webapp/pages/dossiers/DossiersPage";

type Dossier = {
    description: string;
    dataSet: string;
    sections: { name: string; dataElements: string[] }[];
    indicatorGroup: string;
    indicators: string[];
};

// TinyMCE needs a real browser: a textarea stands in for it
vi.mock("$/webapp/components/rich-text-editor/RichTextEditor", () => ({
    RichTextEditor: (props: { initialValue: string; onChange: (html: string) => void }) => (
        <textarea
            aria-label="editor"
            defaultValue={props.initialValue}
            onChange={event => props.onChange(event.target.value)}
        />
    ),
}));

const service = HealthService.create({ id: "svc", code: "HS_X_AB", name: "Service AB" });

describe("toSupportedLocale", () => {
    it("keeps the language and falls back to English", () => {
        expect(toSupportedLocale("es")).toBe("es");
        expect(toSupportedLocale("pt_BR")).toBe("pt");
        expect(toSupportedLocale("ar-EG")).toBe("ar");
        expect(toSupportedLocale("ru")).toBe("en");
        expect(toSupportedLocale(undefined)).toBe("en");
    });
});

describe("DossiersPage", () => {
    it("stops announcing a load when the editor opens before the dossier is loaded", async () => {
        renderPage(givenADossierThatNeverFinishesLoading(), { user: anAdmin() });
        await chooseService("Service AB");
        verifyLoadingIsAnnounced();

        await clickOnEdit();

        await waitUntilEditable("<p>Original</p>");
        verifyLoadingIsNotAnnounced();
    });
});

describe("DossierReader", () => {
    it("shows the description, the data sets and the indicator groups, without the Comments section", async () => {
        const compositionRoot = givenADossier({
            description: "<p>About the service</p>",
            dataSet: "Zeta set",
            sections: [
                { name: "Section 1", dataElements: ["Element 1"] },
                { name: "Comments", dataElements: [] },
            ],
            indicatorGroup: "Group 1",
        });
        renderReader(compositionRoot, { canEdit: true });

        await verifyDescription("About the service");
        await verifyDataSet("Zeta set");
        await verifySection("Section 1");
        await verifyDataElement("Element 1");
        verifyNoSection("Comments");
        verifyIndicatorGroup("Group 1");
    });

    it("lists the indicators by name", async () => {
        const compositionRoot = givenADossier({ indicators: ["Beta", "Alpha"] });
        renderReader(compositionRoot, { canEdit: true });

        await verifyIndicatorsInOrder(["Alpha", "Beta"]);
    });

    it("offers editing the description to who can manage", async () => {
        renderReader(givenADossier(), { canEdit: true });

        await verifyEditingIsOffered();
    });

    it("does not offer editing to the others", async () => {
        const compositionRoot = givenADossier({ description: "<p>About the service</p>" });
        renderReader(compositionRoot, { canEdit: false });

        await verifyDescription("About the service");
        verifyEditingIsNotOffered();
    });
});

describe("DossierEditor", () => {
    it("marks the changes as unsaved until the description is saved", async () => {
        const { compositionRoot } = givenAnEditableDescription({ en: "<p>Original</p>" });
        renderEditor(compositionRoot);
        await waitUntilEditable("<p>Original</p>");
        verifyNoUnsavedChanges();

        writeDescription("<p>Changed</p>");
        verifyUnsavedChanges();
        clickOnSave();

        await verifyDescriptionIsSaved();
    });

    it("saves the edited description in the chosen language", async () => {
        const { compositionRoot, textRepositoryMock } = givenAnEditableDescription({
            en: "<p>Original</p>",
            fr: "<p>Texte</p>",
        });
        renderEditor(compositionRoot);

        chooseLanguage("fr");
        await waitUntilEditable("<p>Texte</p>");
        writeDescription("<p>Nouveau texte</p>");
        clickOnSave();

        await verifySavedTranslations(textRepositoryMock, [
            { property: "DESCRIPTION", locale: "fr", value: "<p>Nouveau texte</p>" },
            { property: "DESCRIPTION", locale: "en", value: "<p>Original</p>" },
        ]);
    });

    it("reports that saving failed", async () => {
        renderEditor(givenAFailingSave({ description: "<p>Original</p>", reason: "Conflict" }));
        await waitUntilEditable("<p>Original</p>");

        writeDescription("<p>Changed</p>");
        clickOnSave();

        await verifySaveFailed();
    });

    it("explains why the description could not be loaded, and does not allow saving", async () => {
        renderEditor(givenAFailingLoad("Network error"));

        await verifyNotice("The description could not be loaded", "Network error");
        verifySavingIsNotAllowed();
    });
});

/* Preconditions */

/** A service with one data set and one indicator group. */
function givenADossier(dossier: Partial<Dossier> = {}): CompositionRoot {
    const {
        description = "",
        dataSet = "Data set",
        sections = [],
        indicatorGroup = "Indicator group",
        indicators = [],
    } = dossier;
    const ofTheService = [{ attributeId: "a", value: "_AB" }];

    return getTestCompositionRoot({
        healthServiceTextRepository: textRepository({ getText: () => success(description) }),
        dossierRepository: {
            getDataSets: () =>
                success([{ id: "ds1", name: dataSet, attributeValues: ofTheService }]),
            getIndicatorGroups: () =>
                success([{ id: "ig1", name: indicatorGroup, attributeValues: ofTheService }]),
            getSections: () =>
                success(
                    sections.map((section, sectionIndex) => ({
                        id: `sec${sectionIndex}`,
                        name: section.name,
                        dataElements: section.dataElements.map((name, index) => ({
                            id: `de${sectionIndex}-${index}`,
                            name,
                            formName: "",
                            description: "",
                        })),
                    }))
                ),
            getIndicators: () =>
                success(
                    indicators.map((name, index) => ({
                        id: `i${index}`,
                        name,
                        formName: "",
                        description: "",
                    }))
                ),
        },
    });
}

function givenADossierThatNeverFinishesLoading(): CompositionRoot {
    const repositories = getTestRepositories();

    return getTestCompositionRoot({
        healthServiceRepository: {
            ...repositories.healthServiceRepository,
            getHealthServices: () => success([service]),
        },
        healthServiceTextRepository: textRepository({ getText: () => success("<p>Original</p>") }),
        dossierRepository: {
            ...repositories.dossierRepository,
            getDataSets: () => Future.fromComputation(() => () => {}),
        },
    });
}

function givenAnEditableDescription(descriptions: Partial<Record<Locale, string>>) {
    const textRepositoryMock = imock<HealthServiceTextRepository>();
    when(textRepositoryMock.getText(anything(), anything())).thenCall(
        (_id: string, locale: Locale) => success(descriptions[locale] ?? "")
    );
    const translations = Object.entries(descriptions).map(([locale, value]) => ({
        property: "DESCRIPTION",
        locale,
        value,
    }));
    when(textRepositoryMock.getTranslations(service.id)).thenReturn(
        success(HealthServiceTranslations.create({ healthServiceId: service.id, translations }))
    );
    when(textRepositoryMock.saveTranslations(anything())).thenReturn(success<void>(undefined));
    const compositionRoot = getTestCompositionRoot({
        healthServiceTextRepository: instance(textRepositoryMock),
    });

    return { compositionRoot, textRepositoryMock };
}

function givenAFailingSave({
    description,
    reason,
}: {
    description: string;
    reason: string;
}): CompositionRoot {
    return givenATextRepository({
        getText: () => success(description),
        saveTranslations: () => Future.error(new Error(reason)),
    });
}

function givenAFailingLoad(reason: string): CompositionRoot {
    return givenATextRepository({ getText: () => Future.error(new Error(reason)) });
}

function givenATextRepository(overrides: Partial<HealthServiceTextRepository>): CompositionRoot {
    return getTestCompositionRoot({ healthServiceTextRepository: textRepository(overrides) });
}

function textRepository(
    overrides: Partial<HealthServiceTextRepository>
): HealthServiceTextRepository {
    return { ...getTestRepositories().healthServiceTextRepository, ...overrides };
}

/* Rendering and actions */

function renderReader(compositionRoot: CompositionRoot, { canEdit }: { canEdit: boolean }) {
    getReactComponent(
        <MemoryRouter>
            <DossierReader
                service={service}
                canEdit={canEdit}
                onCounts={() => {}}
                onLoadingChange={() => {}}
            />
        </MemoryRouter>,
        { compositionRoot }
    );
}

function anAdmin() {
    return createUser({ userGroups: [{ id: "adminGroupId", name: "Admins" }] });
}

function renderPage(compositionRoot: CompositionRoot, { user }: { user: User }) {
    getReactComponent(
        <MemoryRouter initialEntries={["/dossiers"]}>
            <DossiersPage />
        </MemoryRouter>,
        { compositionRoot, currentUser: user }
    );
}

async function chooseService(name: string) {
    const option = await screen.findByRole<HTMLOptionElement>("option", { name });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: option.value } });
}

async function clickOnEdit() {
    fireEvent.click(await screen.findByRole("button", { name: /Edit/ }));
}

function renderEditor(compositionRoot: CompositionRoot) {
    getReactComponent(
        <MemoryRouter>
            <DossierEditor service={service} />
        </MemoryRouter>,
        { compositionRoot }
    );
}

/** The editor shows the text and, a moment later, allows saving. */
async function waitUntilEditable(description: string) {
    await screen.findByDisplayValue(description);
    await waitFor(() => expect(getSaveButton()).toBeEnabled());
}

function chooseLanguage(locale: Locale) {
    fireEvent.change(screen.getByTestId("editor-language"), { target: { value: locale } });
}

function writeDescription(html: string) {
    fireEvent.change(screen.getByLabelText("editor"), { target: { value: html } });
}

function clickOnSave() {
    fireEvent.click(getSaveButton());
}

function getSaveButton() {
    return screen.getByRole("button", { name: "Save" });
}

/* Verifications */

async function verifyDescription(text: string) {
    expect(await screen.findByText(text)).toBeInTheDocument();
}

async function verifyDataSet(name: string) {
    const heading = await screen.findByRole("heading", { name: `Data Set: ${name}` });
    expect(heading).toBeInTheDocument();
}

async function verifySection(name: string) {
    expect(await screen.findByText(`Section: ${name}`)).toBeInTheDocument();
}

/** Only meaningful once another section has been verified. */
function verifyNoSection(name: string) {
    expect(screen.queryByText(`Section: ${name}`)).not.toBeInTheDocument();
}

async function verifyDataElement(name: string) {
    expect(await screen.findByText(name)).toBeInTheDocument();
}

function verifyIndicatorGroup(name: string) {
    expect(screen.getByText(`Indicator Group: ${name}`)).toBeInTheDocument();
}

async function verifyIndicatorsInOrder(names: string[]) {
    const [first = ""] = names;
    await screen.findByText(first);
    const cells = screen.getAllByRole("cell").map(cell => cell.textContent ?? "");
    expect(cells.filter(text => names.includes(text))).toEqual(names);
}

async function verifyEditingIsOffered() {
    expect(await screen.findByRole("button", { name: /Edit/ })).toBeInTheDocument();
}

function verifyEditingIsNotOffered() {
    expect(screen.queryByRole("button", { name: /Edit/ })).not.toBeInTheDocument();
}

function verifyNoUnsavedChanges() {
    expect(getSaveButton()).toHaveAttribute("data-state", "idle");
}

function verifyUnsavedChanges() {
    expect(getSaveButton()).toHaveAttribute("data-state", "dirty");
}

function verifyLoadingIsAnnounced() {
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
}

function verifyLoadingIsNotAnnounced() {
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
}

async function verifyDescriptionIsSaved() {
    await waitFor(() => expect(getSaveButton()).toHaveAttribute("data-state", "saved"));
}

async function verifySaveFailed() {
    await waitFor(() => expect(getSaveButton()).toHaveAttribute("data-state", "error"));
}

async function verifySavedTranslations(
    textRepositoryMock: HealthServiceTextRepository,
    expected: Translation[]
) {
    await waitFor(() => verify(textRepositoryMock.saveTranslations(anything())).called());
    const [saved] = capture(textRepositoryMock.saveTranslations).first();
    expect(saved?.translations).toEqual(expected);
}

async function verifyNotice(title: string, reason: string) {
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText(reason)).toBeInTheDocument();
}

function verifySavingIsNotAllowed() {
    expect(getSaveButton()).toBeDisabled();
}

const success = <T,>(value: T) => Future.success<Error, T>(value);
