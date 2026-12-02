import { anything, deepEqual, imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { ProgramResource } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramResourcesUseCase } from "$/domain/usecases/GetProgramResourcesUseCase";
import { success, program } from "./useCaseFixtures";

describe("GetProgramResourcesUseCase", () => {
    it("GetProgramResources makes no request without resources", async () => {
        const repository = givenProgramResources([], []);

        await new GetProgramResourcesUseCase(instance(repository))
            .execute(program, createSettings())
            .toPromise();

        verify(repository.getResources(anything())).never();
    });

    it("GetProgramResources lists the chosen ones first, without repeating them", async () => {
        const resource = (id: string, type: ProgramResource["type"]): ProgramResource => ({
            id,
            name: id,
            description: "",
            type,
        });
        const repository = givenProgramResources(
            [resource("dash", "dashboards"), resource("chart", "eventCharts")],
            [resource("chart", "eventCharts"), resource("report", "eventReports")]
        );

        const resources = await new GetProgramResourcesUseCase(instance(repository))
            .execute(
                {
                    ...program,
                    attributeValues: [
                        { attributeId: "other", value: "nope" },
                        {
                            attributeId: defaultMetadataIds.programResourcesAttribute,
                            value: "(dash; chart)",
                        },
                    ],
                },
                createSettings()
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
    return repository;
}
