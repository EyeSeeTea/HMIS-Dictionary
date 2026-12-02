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
import { AppSettingsAttrs } from "$/domain/entities/AppSettings";
import { Future } from "$/domain/entities/generic/Future";
import { HealthService } from "$/domain/entities/HealthService";
import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { AppSettingsRepository } from "$/domain/repositories/AppSettingsRepository";
import { NamedRef } from "$/domain/entities/Ref";
import { getReactComponent } from "$/utils/tests";
import { AdminPage } from "$/webapp/pages/admin/AdminPage";

const success = <T,>(value: T) => Future.success<Error, T>(value);

describe("AdminPage", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("tells which dossier configuration checks pass and which fail", async () => {
        givenAReloadableApp();
        const { compositionRoot } = givenAnInstance({ healthServices: [] });
        renderAdmin(compositionRoot);

        await verifyCheckFails("healthServiceCodes");
        verifyCheckPasses("adminGroup");
        verifyCheckPasses("healthServiceAttribute");
    });

    it("saves only the blacklisted data sets, chosen by name, and reloads the app", async () => {
        const reload = givenAReloadableApp();
        const { compositionRoot, settings } = givenAnInstance({
            dataSets: [
                { id: "ds1", name: "Data set 1" },
                { id: "ds2", name: "Data set 2" },
            ],
        });
        renderAdmin(compositionRoot);

        await chooseBlacklistedDataSets(["Data set 2", "Data set 1"]);
        verifyBlacklistedDataSetIsShown("blacklistedDs (not found)");
        submitBlacklistedDataSets();

        await verifyAppReloads(reload);
        verifySavedChanges(settings, {
            blacklist: {
                ...createSettings().blacklist,
                dataSetIds: ["blacklistedDs", "ds2", "ds1"],
            },
        });
    });

    it("clears the group to share tables with, keeping the other metadata settings", async () => {
        const reload = givenAReloadableApp();
        const { compositionRoot, settings } = givenAnInstance();
        renderAdmin(compositionRoot);

        await chooseNoSharingGroup();
        submitSharingGroup();

        await verifyAppReloads(reload);
        verifySavedChanges(settings, {
            metadataIds: { ...defaultMetadataIds, allUsersGroup: undefined },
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

/** An instance where every dossier configuration check passes, unless told otherwise. */
function givenAnInstance({
    healthServices = [HealthService.create({ id: "h", code: "A_B_C", name: "H" })],
    dataSets = [],
}: { healthServices?: HealthService[]; dataSets?: NamedRef[] } = {}) {
    const settings = imock<AppSettingsRepository>();
    when(settings.get()).thenReturn(success(createSettings()));
    when(settings.update(anything())).thenReturn(success(undefined));
    const compositionRoot = getTestCompositionRoot({
        userGroupRepository: {
            getAll: () =>
                success([
                    { id: "g1", name: "Zeta" },
                    { id: "g2", name: "Alpha" },
                ]),
            exists: () => success(true),
        },
        healthServiceRepository: {
            getGroupSets: () => success([{ id: "gs1", name: "Services" }]),
            getHealthServices: () => success(healthServices),
        },
        attributeRepository: {
            getAll: () =>
                success([
                    {
                        id: defaultMetadataIds.healthServiceAttribute,
                        name: "serviceCode",
                        dataSetAttribute: true,
                        indicatorGroupAttribute: true,
                        dataElementAttribute: false,
                        programAttribute: false,
                    },
                ]),
        },
        metadataListRepository: {
            getAll: model => success(model === "dataSets" ? dataSets : []),
        },
        appSettingsRepository: instance(settings),
    });

    return { compositionRoot, settings };
}

/* Rendering and actions */

function renderAdmin(compositionRoot: CompositionRoot) {
    getReactComponent(<AdminPage />, { compositionRoot, settings: createSettings() });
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

type Check = "adminGroup" | "healthServiceCodes" | "healthServiceAttribute";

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
