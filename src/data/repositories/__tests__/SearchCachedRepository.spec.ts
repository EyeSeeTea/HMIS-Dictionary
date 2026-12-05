import { imock, instance, verify, when } from "@johanblumenberg/ts-mockito";
import { describe, expect, it } from "vitest";
import { CacheEntry, MetadataCache } from "$/data/IndexedDbCache";
import { SearchCachedRepository } from "$/data/repositories/SearchCachedRepository";
import { SearchRepository } from "$/domain/repositories/SearchRepository";
import { NamedRef } from "$/domain/entities/Ref";
import { Future } from "$/domain/entities/generic/Future";

const day = 24 * 60 * 60 * 1000;

describe("SearchCachedRepository", () => {
    it("loads from the server once, while the signature is the same", async () => {
        const options = [{ id: "co", name: "Option" }];
        const { repository, inner } = givenCachedCategoryOptions(options, "s1");

        const first = await repository.getCategoryOptions().toPromise();
        const second = await repository.getCategoryOptions().toPromise();

        expect(first).toEqual(options);
        expect(second).toEqual(options);
        verify(inner.getCategoryOptions()).once();
    });

    it("loads again when the signature changes", async () => {
        const { repository, inner, state } = givenCachedCategoryOptions([], "s1");

        await repository.getCategoryOptions().toPromise();
        state.signature = "s2";
        await repository.getCategoryOptions().toPromise();

        verify(inner.getCategoryOptions()).twice();
    });

    it("loads again when the entry is too old", async () => {
        const { repository, inner, state } = givenCachedCategoryOptions([], "s1");

        await repository.getCategoryOptions().toPromise();
        state.now += day + 1;
        await repository.getCategoryOptions().toPromise();

        verify(inner.getCategoryOptions()).twice();
    });

    it("loads from the server when the signature fails", async () => {
        const inner = givenCategoryOptions([]);
        const repository = new SearchCachedRepository(
            instance(inner),
            () => Future.error(new Error("No signature")),
            { get: () => success(undefined), set: () => success(undefined) }
        );

        await repository.getCategoryOptions().toPromise();
        await repository.getCategoryOptions().toPromise();

        verify(inner.getCategoryOptions()).twice();
    });
});

function givenCategoryOptions(options: NamedRef[]) {
    const repository = imock<SearchRepository>();
    when(repository.getCategoryOptions()).thenReturn(success(options));
    return repository;
}

function givenCachedCategoryOptions(options: NamedRef[], signature: string) {
    const entries = new Map<string, CacheEntry>();
    const cache: MetadataCache = {
        get: key => success(entries.get(key)),
        set: (key, entry) => {
            entries.set(key, entry);
            return success(undefined);
        },
    };
    const inner = givenCategoryOptions(options);
    const state = { signature, now: 1000 };
    const repository = new SearchCachedRepository(
        instance(inner),
        () => success(state.signature),
        cache,
        () => state.now
    );

    return { repository, inner, state };
}

const success = <T>(value: T) => Future.success<Error, T>(value);
