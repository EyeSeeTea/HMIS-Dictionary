import { anything, imock, instance, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { Program } from "$/domain/entities/Program";
import { OrgUnitRepository } from "$/domain/repositories/OrgUnitRepository";
import { GetProgramsUseCase } from "$/domain/usecases/GetProgramsUseCase";
import { success, program } from "./useCaseFixtures";

const settings = createSettings();

describe("GetProgramsUseCase", () => {
    it("leaves out blacklisted programs, unless linked by name", async () => {
        const listed = [program, { ...program, id: "blacklistedProgram" }];
        const useCase = givenPrograms(listed);

        const all = await useCase.execute(settings).toPromise();
        expect(all.map(({ id }) => id)).toEqual([program.id]);

        const linked = await useCase.execute(settings, { name: "Linked" }).toPromise();
        expect(linked).toHaveLength(2);
    });
});

function givenPrograms(listed: Program[]) {
    const repository = imock<ProgramRepository>();
    when(repository.getAll()).thenReturn(success(listed));
    when(repository.getByName(anything())).thenReturn(success(listed));
    return new GetProgramsUseCase(instance(repository), instance(imock<OrgUnitRepository>()));
}
