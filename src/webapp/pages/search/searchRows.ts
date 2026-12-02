import { SearchCatalog, SearchObject } from "$/domain/entities/SearchCatalog";
import { SearchRow } from "$/domain/entities/SearchFilter";

export type SearchTableRow = { id: string; object: SearchObject; row: SearchRow };

/** `rows()` follows the order of `objects`, one for one. */
export function getTableRows(catalog: SearchCatalog): SearchTableRow[] {
    const rows = catalog.rows();

    return catalog.objects.flatMap((object, index) => {
        const row = rows[index];
        return row ? [{ id: `${object.type}-${object.id}`, object, row }] : [];
    });
}
