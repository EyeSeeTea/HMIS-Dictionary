import { Future } from "$/domain/entities/generic/Future";
import { Program } from "$/domain/entities/Program";

export function fake<T>(methods: Partial<T>): T {
    return methods as T;
}

export const success = <T>(value: T) => Future.success<Error, T>(value);

export const program: Program = {
    id: "p1",
    name: "Program",
    description: "",
    stageIds: ["stage1"],
    attributeValues: [],
    canReadData: true,
};
