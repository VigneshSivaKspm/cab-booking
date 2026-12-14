import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: unknown[] = [];
vi.mock("firebase/functions", () => ({
  httpsCallable: () => async (data: unknown) => {
    sent.push(data);
    return { data: { ok: true } };
  },
}));
vi.mock("./firebase", () => ({ getFns: async () => ({}) }));

const { api } = await import("./api");

describe("callable payloads", () => {
  beforeEach(() => (sent.length = 0));

  // The SDK would turn `undefined` into `null`, which the server rejects.
  it("omits optional fields instead of sending them as undefined", async () => {
    await api.adminSetQuotation("b1", 18500);
    await api.adminChangeStatus("b1", "confirmed");
    expect(sent).toHaveLength(2);
    expect(Object.keys(sent[0] as object)).toEqual(["bookingId", "amount"]);
    expect(Object.keys(sent[1] as object)).toEqual(["bookingId", "to"]);
  });
});
