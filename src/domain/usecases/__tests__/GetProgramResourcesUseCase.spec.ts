import { defaultMetadataIds } from "$/domain/entities/MetadataIds";
import { describe, expect, it, vi } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { ProgramResource } from "$/domain/entities/Program";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { GetProgramResourcesUseCase } from "$/domain/usecases/GetProgramResourcesUseCase";
import { fake, success, program } from "./useCaseFixtures";

describe("GetProgramResourcesUseCase", () => {
    it("GetProgramResources makes no request without resources", async () => {
        const getResources = vi.fn(() => success([]));
        const getEventResources = vi.fn(() => success([]));
        const repository = fake<ProgramRepository>({ getResources, getEventResources });

        await new GetProgramResourcesUseCase(repository)
            .execute(program, createSettings())
            .toPromise();

        expect(getResources).not.toHaveBeenCalled();
    });

    it("GetProgramResources lists the chosen ones first, without repeating them", async () => {
        const resource = (id: string, type: ProgramResource["type"]): ProgramResource => ({
            id,
            name: id,
            description: "",
            type,
        });
        const getResources = vi.fn((_ids: string[]) =>
            success([resource("dash", "dashboards"), resource("chart", "eventCharts")])
        );
        const repository = fake<ProgramRepository>({
            getResources,
            getEventResources: () =>
                success([resource("chart", "eventCharts"), resource("report", "eventReports")]),
        });

        const resources = await new GetProgramResourcesUseCase(repository)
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

        expect(getResources).toHaveBeenCalledWith(["dash", "chart"]);
        expect(resources.map(({ id }) => id)).toEqual(["dash", "chart", "report"]);
    });
});
