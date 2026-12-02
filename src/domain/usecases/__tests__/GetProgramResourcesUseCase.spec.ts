import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { ProgramResource } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramResourcesUseCase } from "$/domain/usecases/GetProgramResourcesUseCase";
import { success, program } from "./useCaseFixtures";

describe("GetProgramResourcesUseCase", () => {
    it("skips loading chosen resources when the program has none configured", async () => {
        const { repository, useCase } = givenProgramResources([], []);
        const programWithoutResources = { ...program, attributeValues: [] };

        await useCase.execute(programWithoutResources, createSettings()).toPromise();

        verify(repository.getResources(anything())).never();
    });

    it("GetProgramResources lists the chosen ones first, without repeating them", async () => {
        const { repository, useCase } = givenProgramResources(
            [resource("dash", "dashboards"), resource("chart", "eventCharts")],
            [resource("chart", "eventCharts"), resource("report", "eventReports")]
        );

        const resourcesAttribute = "resources";
        const { metadataIds } = createSettings();
        const settings = createSettings({
            metadataIds: { ...metadataIds, programResourcesAttribute: resourcesAttribute },
        });
        const resources = await useCase
            .execute(
                {
                    ...program,
                    attributeValues: [
                        { attributeId: "other", value: "nope" },
                        {
                            attributeId: resourcesAttribute,
                            value: "(dash; chart)",
                        },
                    ],
                },
                settings
            )
            .toPromise();

        verify(repository.getResources(deepEqual(["dash", "chart"]))).called();
        expect(resources.map(({ id }) => id)).toEqual(["dash", "chart", "report"]);
    });
});

function givenProgramResources(resources: ProgramResource[], eventResources: ProgramResource[]) {
    const repository = imock<ProgramRepository>();
    when(repository.getResources(anything())).thenReturn(success(resources));
    when(repository.getEventResources(anything())).thenReturn(success(eventResources));
    return { repository, useCase: new GetProgramResourcesUseCase(instance(repository)) };
}

const resource = (id: string, type: ProgramResource["type"]): ProgramResource => ({
    id,
    name: id,
    description: "",
    type,
});
