import { describe, expect, it } from "vitest";
import { createSettings } from "$/domain/entities/__tests__/fixtures";
import { ProgramRepository } from "$/domain/repositories/ProgramRepository";
import { OrgUnitRepository } from "$/domain/repositories/OrgUnitRepository";
import { GetProgramsUseCase } from "$/domain/usecases/GetProgramsUseCase";
import { fake, success, program } from "./useCaseFixtures";

const settings = createSettings();

describe("GetProgramsUseCase", () => {
    it("leaves out blacklisted programs, unless linked by name", async () => {
        const listed = [program, { ...program, id: "blacklistedProgram" }];
        const useCase = new GetProgramsUseCase(
            fake<ProgramRepository>({
                getAll: () => success(listed),
                getByName: () => success(listed),
            }),
            fake<OrgUnitRepository>({})
        );

        const all = await useCase.execute(settings).toPromise();
        expect(all.map(({ id }) => id)).toEqual([program.id]);

        const linked = await useCase.execute(settings, { name: "Linked" }).toPromise();
        expect(linked).toHaveLength(2);
    });
});
