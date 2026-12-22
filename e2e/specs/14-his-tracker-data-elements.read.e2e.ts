import { Api } from "../support/api";
import { expect, fixtures, test } from "../support/fixtures";
import { config, serviceCode, services } from "../support/data";
import { t } from "../support/i18n";

const COLUMNS = {
    type: t("object_type"),
    group: t("objectGroup_name"),
    service: t("service_name"),
};

type Program = {
    id: string;
    displayName: string;
    attributeValues: { value: string; attribute: { id: string } }[];
    programStages: { programStageDataElements: { dataElement: { id: string } }[] }[];
};

/** The programs Search shows: neither blacklisted nor starting with ~. */
async function visiblePrograms(api: Api): Promise<Program[]> {
    const blacklist = (await api.getKey<string[]>("blacklist_programs")) ?? [];
    const programs = await api.list<Program>("programs", {
        fields: "id,displayName,attributeValues[value,attribute[id]],programStages[programStageDataElements[dataElement[id]]]",
    });
    return programs.filter(
        program => !blacklist.includes(program.id) && !program.displayName.startsWith("~")
    );
}

function elementIdsOf(program: Program): string[] {
    return program.programStages.flatMap(stage =>
        stage.programStageDataElements.map(({ dataElement }) => dataElement.id)
    );
}

/** The tracker data elements Search shows: in no blacklisted group. */
async function shownTrackerElementIds(api: Api): Promise<Set<string>> {
    const { blacklistDEG } = await config(api);
    const elements = await api.list<{ id: string; dataElementGroups: { id: string }[] }>(
        "dataElements",
        { fields: "id,dataElementGroups[id]", filter: "domainType:eq:TRACKER" }
    );
    return new Set(
        elements
            .filter(e => !e.dataElementGroups.some(g => blacklistDEG.includes(g.id)))
            .map(e => e.id)
    );
}

/** A tracker data element Search shows, with the programs it shows as its group. */
async function trackerElement(api: Api) {
    const shown = await shownTrackerElementIds(api);
    const programs = await visiblePrograms(api);
    const elementId = programs.flatMap(elementIdsOf).find(id => shown.has(id));
    test.skip(!elementId, "No tracker data element in a program that Search shows");

    return {
        elementId: elementId!,
        programs: programs
            .filter(program => elementIdsOf(program).includes(elementId!))
            .map(program => program.displayName),
    };
}

test.describe("HIS: tracker data elements in Search", () => {
    test("They are found, with their own type and their programs as the group", async ({
        search,
        api,
    }) => {
        const { elementId, programs } = await trackerElement(api);
        await search.load();
        await search.showColumn(COLUMNS.group);
        await search.filterById(elementId);

        await expect(search.table.rows).toHaveCount(1);
        await expect(await search.table.cell(0, COLUMNS.type)).toHaveText("dataElement (tracker)");
        const group = await search.table.cell(0, COLUMNS.group);
        for (const program of programs) await expect(group).toContainText(program);
    });

    test("Their services are those of their programs", async ({ search, api }) => {
        const attribute = fixtures.healthServiceAttribute;
        const byKey = new Map(
            (await services(api, fixtures.groupSet)).map(s => [serviceCode(s.code), s.displayName])
        );
        const servicesOf = (program: Program): string[] =>
            program.attributeValues
                .filter(value => value.attribute.id === attribute)
                .flatMap(({ value }) => value.split("_").slice(1))
                .flatMap(key => byKey.get(key) ?? []);
        const shown = await shownTrackerElementIds(api);
        const programs = await visiblePrograms(api);
        const program = programs.find(
            p => servicesOf(p).length > 0 && elementIdsOf(p).some(id => shown.has(id))
        );
        test.skip(!program, "No program with a health service and a tracker data element");
        const elementId = elementIdsOf(program!).find(id => shown.has(id))!;
        const expected = programs
            .filter(p => elementIdsOf(p).includes(elementId))
            .flatMap(servicesOf);

        await search.load();
        await search.filterById(elementId);

        const cell = await search.table.cell(0, COLUMNS.service);
        for (const service of expected) await expect(cell).toContainText(service);
    });

    test("The type filter tells them apart from aggregate ones", async ({ search }) => {
        await search.load();
        await search.table.filter(COLUMNS.type, "tracker");
        await expect(search.table.rows.first()).toContainText("dataElement (tracker)");
    });

    test("Aggregate data elements keep their type", async ({ search, api }) => {
        const { blacklistDEG } = await config(api);
        const aggregate = await api.list("dataElements", {
            fields: "id,dataElementGroups[id]",
            filter: "domainType:eq:AGGREGATE",
        });
        const element = aggregate.find(
            (e: any) => !e.dataElementGroups.some((g: any) => blacklistDEG.includes(g.id))
        );
        await search.load();
        await search.filterById(element.id);
        await expect(await search.table.cell(0, COLUMNS.type)).toHaveText("dataElement");
    });
});
