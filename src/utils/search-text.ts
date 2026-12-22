import { deburr } from "$/utils/deburr";

/** A text as searches compare it: not case-sensitive, and "e" finds "é". */
export function searchableText(text: string): string {
    return deburr(text).toLowerCase();
}

/** Whether a text, already passed through searchableText, has all the words of a query, in any order. */
export function hasAllWords(searchable: string, query: string): boolean {
    return query
        .split(/\s+/)
        .filter(Boolean)
        .every(word => searchable.includes(searchableText(word)));
}
