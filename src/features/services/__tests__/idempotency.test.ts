import { describe, expect, it } from "vitest";
import { SEND_CLIENT_ACTION_ID, bookingBody, newClientActionId } from "../idempotency";

describe("bookingBody", () => {
  const body = { clientId: "c1", type: "BATH" };
  const key = newClientActionId();

  it("makes a new key each time, shaped like a UUID", () => {
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(newClientActionId()).not.toBe(key);
  });

  it("sends the key to the API (the API accepts it)", () => {
    expect(SEND_CLIENT_ACTION_ID).toBe(true);
    expect(bookingBody(body, key)).toEqual({ ...body, clientActionId: key });
  });

  it("sends it only if it is a real key, and can be switched off", () => {
    expect(bookingBody(body, key, false)).toBe(body);
    expect(bookingBody(body, key, true)).toEqual({ ...body, clientActionId: key });
    expect(bookingBody(body, "not-a-uuid", true)).toBe(body);
    expect(bookingBody(body, undefined, true)).toBe(body);
  });
});
