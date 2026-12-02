import {
    anything,
    capture,
    fnmock,
    imock,
    instance,
    verify,
    when,
} from "@johanblumenberg/ts-mockito";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompositionRoot } from "$/CompositionRoot";
import { getTestCompositionRoot } from "$/tests/getTestCompositionRoot";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { AppSettings, AppSettingsAttrs } from "$/domain/entities/AppSettings";
import { Future } from "$/domain/entities/generic/Future";
import { HealthService } from "$/domain/entities/HealthService";
import { Attribute } from "$/domain/entities/DossierConfigStatus";
import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { NamedRef } from "$/domain/entities/Ref";
import { getReactComponent } from "$/utils/tests";
import { AdminPage } from "$/webapp/pages/admin/AdminPage";

type Check = "adminGroup" | "healthServiceCodes" | "healthServiceAttribute";

describe("AdminPage", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("tells which dossier configuration checks pass and which fail", async () => {
        givenAReloadableApp();
        const serviceAttributeId = "service-code";
        const appSettings = createSettings({
            adminGroup: { id: "admins", name: "Admins" },
            healthServiceGroupSet: { id: "services", name: "Services" },
            dossierConfigComplete: false,
            metadataIds: { ...defaultMetadataIds, healthServiceAttribute: serviceAttributeId },
        });
        const { compositionRoot } = givenAnInstance(appSettings, {
            healthServices: [],
            attributes: [
                {
                    id: serviceAttributeId,
                    name: "Service code",
                    dataSetAttribute: true,
                    indicatorGroupAttribute: true,
                    dataElementAttribute: false,
                    programAttribute: false,
                },
            ],
        });
        renderAdmin(compositionRoot, appSettings);

        await verifyCheckFails("healthServiceCodes");
        verifyCheckPasses("adminGroup");
        verifyCheckPasses("healthServiceAttribute");
    });

    it("saves only the blacklisted data sets, chosen by name, and reloads the app", async () => {
        const reload = givenAReloadableApp();
        const missingDataSetId = "missing-data-set";
        const blacklist = { ...createSettings().blacklist, dataSetIds: [missingDataSetId] };
        const appSettings = createSettings({ blacklist, dossierConfigComplete: false });
        const { compositionRoot, settings } = givenAnInstance(appSettings, {
            dataSets: [
                { id: "ds1", name: "Data set 1" },
                { id: "ds2", name: "Data set 2" },
            ],
        });
        renderAdmin(compositionRoot, appSettings);

        await chooseBlacklistedDataSets(["Data set 2", "Data set 1"]);
        verifyBlacklistedDataSetIsShown(`${missingDataSetId} (not found)`);
        submitBlacklistedDataSets();

        await verifyAppReloads(reload);
        verifySavedChanges(settings, {
            blacklist: {
                ...blacklist,
                dataSetIds: [missingDataSetId, "ds2", "ds1"],
            },
        });
    });

    it("clears the group to share tables with, keeping the other metadata settings", async () => {
        const reload = givenAReloadableApp();
        const metadataIds = { ...defaultMetadataIds, allUsersGroup: "missing-sharing-group" };
        const appSettings = createSettings({ metadataIds, dossierConfigComplete: false });
        const { compositionRoot, settings } = givenAnInstance(appSettings, {
            userGroups: [{ id: "other-group", name: "Other group" }],
        });
        renderAdmin(compositionRoot, appSettings);

        await chooseNoSharingGroup();
        submitSharingGroup();

        await verifyAppReloads(reload);
        verifySavedChanges(settings, {
            metadataIds: { ...metadataIds, allUsersGroup: undefined },
        });
    });
});

/* Preconditions */

/** The page reloads the app after saving: the reload is replaced until the end of the test. */
function givenAReloadableApp() {
    const reload = fnmock<() => void>();
    vi.stubGlobal("location", { ...window.location, reload: instance(reload) });
    return reload;
}

function givenAnInstance(
    appSettings: AppSettings,
    {
        healthServices = [],
        dataSets = [],
        attributes = [],
        userGroups = [],
    }: {
        healthServices?: HealthService[];
        dataSets?: NamedRef[];
        attributes?: Attribute[];
        userGroups?: NamedRef[];
    } = {}
) {
    const settings = imock<AppSettingsRepository>();
    when(settings.get()).thenReturn(success(appSettings));
    when(settings.update(anything())).thenReturn(success(undefined));
    const compositionRoot = getTestCompositionRoot({
        userGroupRepository: {
            getAll: () => success(userGroups),
            exists: () => success(true),
        },
        healthServiceRepository: {
            getGroupSets: () => success([{ id: "gs1", name: "Services" }]),
            getHealthServices: () => success(healthServices),
        },
        attributeRepository: {
            getAll: () => success(attributes),
        },
        metadataListRepository: {
            getAll: model => success(model === "dataSets" ? dataSets : []),
        },
        appSettingsRepository: instance(settings),
    });

    return { compositionRoot, settings };
}

/* Rendering and actions */

function renderAdmin(compositionRoot: CompositionRoot, settings: AppSettings) {
    getReactComponent(<AdminPage />, { compositionRoot, settings });
}

async function chooseBlacklistedDataSets(names: string[]) {
    const select = await screen.findByTestId("ids-submitDS");
    await waitFor(() => expect(select).not.toHaveTextContent("Loading"));
    fireEvent.click(within(select).getByTestId(/input$/));

    for (const name of names) {
        fireEvent.click(await screen.findByText(name));
    }
}

function submitBlacklistedDataSets() {
    fireEvent.click(getById("submitDS"));
}

/** Waits for the stored group, which is not on the instance, before choosing "None". */
async function chooseNoSharingGroup() {
    const select = getById("drpBoxAllUsersUG");
    await waitFor(() => expect(select).toHaveDisplayValue(/not found/));
    fireEvent.change(select, { target: { value: "" } });
}

function submitSharingGroup() {
    fireEvent.click(getById("submitAllUsersUG"));
}

/** The Angular ids are part of the e2e contract, so elements are found by id. */
function getById(id: string): HTMLElement {
    // eslint-disable-next-line testing-library/no-node-access
    const element = document.getElementById(id);
    if (!element) throw new Error(`No element with id ${id}`);
    return element;
}

/* Verifications */

const checkIds: Record<Check, string> = {
    adminGroup: "divUG",
    healthServiceCodes: "divOUG",
    healthServiceAttribute: "divA",
};

async function verifyCheckFails(check: Check) {
    await waitFor(() => expect(getById(checkIds[check])).toHaveAttribute("data-status", "error"));
}

function verifyCheckPasses(check: Check) {
    expect(getById(checkIds[check])).toHaveAttribute("data-status", "ok");
}

function verifyBlacklistedDataSetIsShown(name: string) {
    expect(within(screen.getByTestId("ids-submitDS")).getByText(name)).toBeInTheDocument();
}

async function verifyAppReloads(reload: () => void) {
    await waitFor(() => verify(reload()).called());
}

function verifySavedChanges(settings: AppSettingsRepository, changes: Partial<AppSettingsAttrs>) {
    verify(settings.update(anything())).once();
    expect(capture(settings.update).first()[0]).toEqual(changes);
}

const success = <T,>(value: T) => Future.success<Error, T>(value);
