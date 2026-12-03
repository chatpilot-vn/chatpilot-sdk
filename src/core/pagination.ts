import { ChatPilotError } from "./errors.js";

export interface PageResult<T> {
  items: readonly T[];
  totalPages: number;
}

/**
 * Yield every item from `startPage` through `totalPages`.
 * Stops when a page is empty, `totalPages` is not a finite number, or the last page is reached.
 */
export async function* paginate<T>(
  loadPage: (page: number) => Promise<PageResult<T>>,
  startPage = 1,
): AsyncGenerator<T> {
  if (!Number.isInteger(startPage) || startPage < 1) {
    throw new ChatPilotError("page must be an integer greater than or equal to 1.");
  }

  let page = startPage;
  for (;;) {
    const result = await loadPage(page);
    yield* result.items;
    if (
      result.items.length === 0 ||
      !Number.isFinite(result.totalPages) ||
      page >= result.totalPages
    ) {
      return;
    }
    page += 1;
  }
}
