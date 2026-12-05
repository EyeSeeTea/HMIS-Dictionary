import { getCompositionRoot } from "$/CompositionRoot";
import type { Repositories } from "$/CompositionRoot";
import { getTestRepositories } from "$/data/repositories/testRepositories";

export function getTestCompositionRoot(repositories: Partial<Repositories> = {}) {
    return getCompositionRoot({ ...getTestRepositories(), ...repositories });
}
