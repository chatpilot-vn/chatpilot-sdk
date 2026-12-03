import { describe, expect, it } from "vitest";
import { paginate } from "../src/core/pagination.js";
import { ChatPilotError } from "../src/core/errors.js";

describe("paginate", () => {
  it("yields every page until totalPages", async () => {
    const seen: number[] = [];
    const items = [];
    for await (const item of paginate(async (page) => {
      seen.push(page);
      return {
        items: [`p${page}`],
        totalPages: 3,
      };
    })) {
      items.push(item);
    }
    expect(seen).toEqual([1, 2, 3]);
    expect(items).toEqual(["p1", "p2", "p3"]);
  });

  it("starts at the requested page and stops on an empty page", async () => {
    const items = [];
    for await (const item of paginate(async (page) => {
      if (page === 3) return { items: [], totalPages: 9 };
      return { items: [page], totalPages: 9 };
    }, 2)) {
      items.push(item);
    }
    expect(items).toEqual([2]);
  });

  it("stops when totalPages is not finite", async () => {
    const items = [];
    for await (const item of paginate(async () => ({ items: ["only"], totalPages: Number.NaN }))) {
      items.push(item);
    }
    expect(items).toEqual(["only"]);
  });

  it("rejects a page below 1", async () => {
    await expect(
      paginate(async () => ({ items: [], totalPages: 0 }), 0).next(),
    ).rejects.toBeInstanceOf(ChatPilotError);
  });
});
