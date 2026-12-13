import { describe, expect, it } from "vitest";
import { humanize, labelOf } from "../labels";
import { withParams } from "../url";

describe("labelOf", () => {
  const options = [
    { value: "ON_HOLD", label: "On hold" },
    { value: "COMPLETED", label: "Completed" },
  ];

  it("uses the API's label", () => {
    expect(labelOf(options, "ON_HOLD")).toBe("On hold");
  });

  it("makes a readable label for a code it hasn't been told about", () => {
    expect(labelOf(options, "WAITING_FOR_PARTS")).toBe("Waiting for parts");
  });

  it("shows a dash for nothing", () => {
    expect(labelOf(options, null)).toBe("—");
    expect(labelOf(options, undefined)).toBe("—");
  });
});

describe("humanize", () => {
  it("turns a code into a sentence-case phrase", () => {
    expect(humanize("IN_PROGRESS")).toBe("In progress");
    expect(humanize("CLIENT")).toBe("Client");
  });
});

describe("withParams", () => {
  it("builds a query string and skips empty values", () => {
    expect(withParams("/services", { scope: "past", cursor: "abc", status: null, q: "", page: undefined })).toBe(
      "/services?scope=past&cursor=abc",
    );
  });

  it("returns the bare path when nothing is set", () => {
    expect(withParams("/my", { scope: null })).toBe("/my");
  });

  it("encodes values", () => {
    expect(withParams("/people", { q: "a&b c" })).toBe("/people?q=a%26b+c");
  });

  it("keeps a zero", () => {
    expect(withParams("/x", { page: 0 })).toBe("/x?page=0");
  });
});
