import { anything, capture, fnmock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { AppSettingsD2Repository } from "$/data/repositories/AppSettingsD2Repository";
import { D2DataElement, toDataSet } from "$/data/repositories/DataSetD2Repository";
import {
    fromStored,
    StoredLayoutSettings,
    toStored,
} from "$/data/repositories/LayoutSettingsD2Repository";
import { D2StageDataElement, toProgramStage } from "$/data/repositories/ProgramD2Repository";
import { HealthServiceTextD2Repository } from "$/data/repositories/HealthServiceTextD2Repository";
import { toSearchProgram } from "$/data/repositories/SearchD2Repository";
import { toOptionSet } from "$/data/repositories/d2-mappers";
import { SessionD2Repository } from "$/data/repositories/SessionD2Repository";
import { LayoutSettings } from "$/domain/entities/LayoutSettings";
import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { D2Api } from "$/types/d2-api";

describe("AppSettingsD2Repository", () => {
    it("reads each key, with defaults for what is missing", async () => {
        const { repository } = givenStoredSettings({
            setup_userGroup: { value: "Admins", object: { id: "g1", name: "Admins" } },
            setup_organisationUnitGroupSet: { value: "s1", object: { id: "s1", name: "Services" } },
            setup_dossierConfigComplete: { value: true },
            blacklist_dataSets: ["ds1"],
            notInUse_tag: "Old",
        });
        const settings = await repository.get().toPromise();

        expect(settings.adminGroup).toEqual({ id: "g1", name: "Admins" });
        expect(settings.healthServiceGroupSet).toEqual({ id: "s1", name: "Services" });
        expect(settings.dossierConfigComplete).toBe(true);
        expect(settings.blacklist.dataSetIds).toEqual(["ds1"]);
        expect(settings.blacklist.indicatorGroupIds).toEqual([]);
        expect(settings.blacklist.tag).toBe("Blacklisted");
        expect(settings.notInUse.tag).toBe("Old");
    });

    it("counts a key the user may not read as not configured", async () => {
        const repository = givenAnUnreadableDataStore({ status: 403 });

        const settings = await repository.get().toPromise();

        expect(settings.adminGroup).toBeUndefined();
    });

    it("fails when a key cannot be read for any other reason", async () => {
        const repository = givenAnUnreadableDataStore({ status: 500 });

        await expect(repository.get().toPromise()).rejects.toThrow("Request failed");
    });

    it("only writes the keys that change, in their stored format", async () => {
        const { save, repository } = givenStoredSettings({ blacklist_dataSets: ["ds1"] });
        const settings = await repository.get().toPromise();

        await repository
            .update({ blacklist: { ...settings.blacklist, dataSetIds: ["ds1", "ds2"] } })
            .toPromise();

        expect(capture(save).all()).toEqual([["blacklist_dataSets", ["ds1", "ds2"]]]);
    });

    it("stores the name as the value of the admin group, and the id for the group set", async () => {
        const { save, repository } = givenStoredSettings({});

        await repository
            .update({
                adminGroup: { id: "g2", name: "New" },
                healthServiceGroupSet: { id: "s2", name: "Set" },
            })
            .toPromise();

        expect(capture(save).all()).toEqual([
            ["setup_userGroup", { value: "New", object: { id: "g2", name: "New" } }],
            ["setup_organisationUnitGroupSet", { value: "s2", object: { id: "s2", name: "Set" } }],
        ]);
    });

    it("clears the admin group and the group set, read back as not configured", async () => {
        const { save, repository } = givenStoredSettings({
            setup_userGroup: { value: "Admins", object: { id: "g1", name: "Admins" } },
            setup_organisationUnitGroupSet: { value: "s1", object: { id: "s1", name: "Services" } },
        });

        await repository
            .update({ adminGroup: undefined, healthServiceGroupSet: undefined })
            .toPromise();

        expect(capture(save).all()).toEqual([
            ["setup_userGroup", {}],
            ["setup_organisationUnitGroupSet", {}],
        ]);
        const cleared = await givenStoredSettings({
            setup_userGroup: {},
            setup_organisationUnitGroupSet: {},
        })
            .repository.get()
            .toPromise();
        expect(cleared.adminGroup).toBeUndefined();
        expect(cleared.healthServiceGroupSet).toBeUndefined();
    });

    it("uses the default metadata ids when not stored, and none when cleared", async () => {
        const { save, repository } = givenStoredSettings({});
        const settings = await repository.get().toPromise();
        expect(settings.metadataIds.icd10Attribute).toBe(defaultMetadataIds.icd10Attribute);

        await repository
            .update({ metadataIds: { ...settings.metadataIds, icd10Attribute: undefined } })
            .toPromise();

        expect(capture(save).all()).toEqual([["metadata_icd10Attribute", { value: "" }]]);
        const cleared = await givenStoredSettings({ metadata_icd10Attribute: { value: "" } })
            .repository.get()
            .toPromise();
        expect(cleared.metadataIds.icd10Attribute).toBeUndefined();
        expect(cleared.metadataIds.allUsersGroup).toBe(defaultMetadataIds.allUsersGroup);
    });
});

describe("Layout settings mapping", () => {
    it("keeps the stored format, with access as -1, 0, 1 and 2", () => {
        const layout = LayoutSettings.create({
            view: "indicators",
            advancedUserGroupIds: ["LjRqO9XzQPs"],
            sections: [
                {
                    key: "formula",
                    index: 0,
                    translationKey: "dos_FormulaOfIndicator",
                    access: "everyone",
                    columns: [],
                },
                {
                    key: "numerator",
                    index: 1,
                    translationKey: "dos_NumeratorIndicator",
                    access: "advanced",
                    columns: [
                        { key: "type", index: 0, translationKey: "dos_Type", access: "admin" },
                        {
                            key: "name",
                            index: 1,
                            translationKey: "dos_NameIndicator",
                            access: "nobody",
                        },
                    ],
                },
            ],
        });

        const stored = toStored(layout);

        expect(stored).toEqual({
            advancedUserGroups: ["LjRqO9XzQPs"],
            accesses: {
                formula: { index: 0, translationKey: "dos_FormulaOfIndicator", access: 2 },
                numerator: {
                    index: 1,
                    translationKey: "dos_NumeratorIndicator",
                    access: 1,
                    columns: {
                        type: { index: 0, translationKey: "dos_Type", access: 0 },
                        name: { index: 1, translationKey: "dos_NameIndicator", access: -1 },
                    },
                },
            },
        });
    });

    it("reads back what it writes", () => {
        const defaults = LayoutSettings.defaults("programs", "LjRqO9XzQPs");
        const read = fromStored("programs", toStored(defaults));

        expect(read.sections).toEqual(defaults.sections);
    });

    it("reads -1 as nobody", () => {
        const stored = givenStoredFormula(-1);

        const read = fromStored("indicators", stored);

        expect(read.sections[0]?.access).toBe("nobody");
    });

    it("reads an unknown access as admin only", () => {
        const read = fromStored("indicators", givenStoredFormula(7));

        expect(read.sections[0]?.access).toBe("admin");
    });
});

describe("Data set mapping", () => {
    it("uses the data set's category combo override, or else the element's own", () => {
        const dataSet = toDataSet({
            id: "ds",
            displayName: "DS",
            sections: [
                {
                    id: "s",
                    displayName: "S",
                    dataElements: [dataSetElement("a"), dataSetElement("b")],
                },
            ],
            dataSetElements: [
                {
                    categoryCombo: { id: "override", displayName: "Override" },
                    dataElement: dataSetElement("a"),
                },
                { dataElement: dataSetElement("b") },
                { dataElement: dataSetElement("outside") },
            ],
        });
        const [first, second] = dataSet.sections[0]?.dataElements ?? [];

        expect(first?.categoryCombo.id).toBe("override");
        expect(second?.categoryCombo.id).toBe("own");
        expect(first?.optionNames).toEqual(["Yes"]);
        expect(dataSet.hasRealSections).toBe(true);
        expect(dataSet.dataElementIds).toEqual(["a", "b", "outside"]);
    });

    it("leaves out the elements of a section that are no longer in the data set", () => {
        const dataSet = toDataSet({
            id: "ds",
            displayName: "DS",
            sections: [
                {
                    id: "s",
                    displayName: "S",
                    dataElements: [dataSetElement("a"), dataSetElement("orphan")],
                },
            ],
            dataSetElements: [{ dataElement: dataSetElement("a") }],
        });

        expect(dataSet.sections[0]?.dataElements.map(de => de.id)).toEqual(["a"]);
    });

    it("uses a virtual section when there are none", () => {
        const dataSet = toDataSet({
            id: "ds",
            displayName: "DS",
            sections: [],
            dataSetElements: [{ dataElement: dataSetElement("a") }],
        });

        expect(dataSet.hasRealSections).toBe(false);
        expect(dataSet.sections.map(section => [section.id, section.name])).toEqual([
            ["DataElements", "Data Elements"],
        ]);
        expect(dataSet.sections[0]?.dataElements.map(de => de.id)).toEqual(["a"]);
    });
});

describe("Program stage mapping", () => {
    it("takes compulsory from the stage's data elements, and keeps all ids", () => {
        const stage = toProgramStage({
            id: "stage",
            displayName: "Stage",
            repeatable: true,
            sortOrder: 2,
            programStageSections: [
                { id: "s", displayName: "S", dataElements: [stageElement("a")] },
            ],
            programStageDataElements: [
                { compulsory: true, dataElement: stageElement("a") },
                { compulsory: false, dataElement: stageElement("notInASection") },
            ],
        });

        expect(stage.sections[0]?.dataElements[0]?.compulsory).toBe(true);
        expect(stage.sections[0]?.dataElements[0]?.groupIds).toEqual(["group"]);
        expect(stage.dataElementIds).toEqual(["a", "notInASection"]);
    });

    it("uses a virtual section when there are none", () => {
        const stage = toProgramStage({
            id: "stage",
            displayName: "Stage",
            repeatable: false,
            sortOrder: 1,
            programStageSections: [],
            programStageDataElements: [{ compulsory: true, dataElement: stageElement("a") }],
        });

        expect(stage.hasRealSections).toBe(false);
        expect(stage.sections[0]?.dataElements[0]?.compulsory).toBe(true);
    });
});

describe("Search program mapping", () => {
    it("keeps the attribute values of a program", () => {
        const program = toSearchProgram({
            id: "program",
            code: "P",
            displayName: "Program",
            attributeValues: [{ value: "PRG_CD1_CD2", attribute: { id: "service-code" } }],
            programStages: [{ programStageDataElements: [{ dataElement: { id: "a" } }] }],
        });

        expect(program.attributeValues).toEqual([
            { attributeId: "service-code", value: "PRG_CD1_CD2" },
        ]);
    });
});

describe("toOptionSet", () => {
    it("skips the nulls the API answers for gaps in the sort order", () => {
        const optionSet = toOptionSet({
            displayName: "Set",
            options: [null, { id: "a", displayName: "A" }, null],
        });

        expect(optionSet?.options).toEqual([{ id: "a", code: "", name: "A" }]);
    });
});

describe("HealthServiceTextD2Repository", () => {
    const stored = {
        description: "<p>Default</p>",
        translations: [
            { locale: "es", property: "NAME", value: "Nombre" },
            { locale: "es", property: "DESCRIPTION", value: "<p>Hola</p>" },
        ],
    };
    it("reads the description of the locale from its translations", async () => {
        expect(await getHealthServiceText(stored, "es")).toBe("<p>Hola</p>");
    });

    it("uses the description when the locale has no translation", async () => {
        expect(await getHealthServiceText(stored, "fr")).toBe("<p>Default</p>");
    });
});

describe("SessionD2Repository", () => {
    it("is active when the server answers pong", async () => {
        expect(await check(response(blob("pong")))).toBe(true);
    });

    it("is not active when it answers something else, as a login page", async () => {
        expect(await check(response(blob("<html>")))).toBe(false);
    });

    it("is not active when the server says there is no session (P1)", async () => {
        const error = Object.assign(new Error("401"), { response: { status: 401 } });
        expect(await check(rejected(error))).toBe(false);
    });

    it("says nothing about the session when a request fails for other reasons", async () => {
        expect(await check(rejected())).toBe(true);
    });
});

function givenDataStore(store: object) {
    return asApi({
        dataStore: (namespace: string) => {
            expect(namespace).toBe("HMIS_Dictionary");
            return store;
        },
    });
}

function givenAnUnreadableDataStore({ status }: { status: number }) {
    const error = Object.assign(new Error("Request failed"), { response: { status } });

    return new AppSettingsD2Repository(givenDataStore({ get: () => rejected(error) }));
}

function givenStoredSettings(keys: Record<string, unknown>) {
    const save = fnmock<(key: string, value: unknown) => ReturnType<typeof response<undefined>>>();
    when(save(anything(), anything())).thenReturn(response(undefined));
    const api = givenDataStore({
        get: (key: string) => response(keys[key]),
        save: instance(save),
    });
    return { save, repository: new AppSettingsD2Repository(api) };
}

function givenStoredFormula(access: number): StoredLayoutSettings {
    const formula = { index: 0, translationKey: "dos_FormulaOfIndicator", access };
    return { advancedUserGroups: [], accesses: { formula } } as StoredLayoutSettings;
}

const dataSetElement = (id: string): D2DataElement => ({
    id,
    displayName: id,
    valueType: "NUMBER",
    optionSet: { options: [{ displayName: "Yes" }] },
    categoryCombo: { id: "own", displayName: "Own" },
});

const stageElement = (id: string): D2StageDataElement => ({
    id,
    displayName: id,
    valueType: "TEXT",
    dataElementGroups: [{ id: "group" }],
});

function getHealthServiceText(stored: object, locale: "en" | "es" | "fr") {
    return new HealthServiceTextD2Repository(asApi({ get: () => response(stored) }))
        .getText("id", locale)
        .toPromise();
}

const check = (result: ReturnType<typeof response> | ReturnType<typeof rejected>) =>
    new SessionD2Repository(asApi({ request: () => result })).isActive().toPromise();

// jsdom's Blob has no text()
const blob = (text: string) => ({ text: () => Promise.resolve(text) });

const response = <T>(data: T) => ({ getData: () => Promise.resolve(data), cancel: () => {} });
const rejected = (error = new Error("Network error")) => ({
    getData: () => Promise.reject(error),
    cancel: () => {},
});
const asApi = (api: unknown) => api as D2Api;
