import { describe, expect, it } from "vitest";
import { isActiveFor, parseTrainingQuery } from "../query";
import { assignSchema, moduleSchema, moduleUpdateSchema } from "../schemas";

describe("training list address", () => {
  it("shows everything from the first page by default, and falls back on nonsense", () => {
    expect(parseTrainingQuery({})).toEqual({ show: "all", cursor: undefined });
    expect(parseTrainingQuery({ show: "weird", cursor: "x".repeat(400) })).toEqual({ show: "all", cursor: undefined });
    expect(parseTrainingQuery({ show: ["off", "on"], cursor: "c1" })).toEqual({ show: "off", cursor: "c1" });
  });

  it("maps the tab to the API filter", () => {
    expect(isActiveFor("all")).toBeUndefined();
    expect(isActiveFor("on")).toBe(true);
    expect(isActiveFor("off")).toBe(false);
  });
});

describe("module check", () => {
  const good = { title: "  Safe lifting ", description: " How to move a person safely. ", durationMinutes: "90" };

  it("tidies the text and reads the minutes (typed as text) as a number", () => {
    expect(moduleSchema.parse(good)).toEqual({ title: "Safe lifting", description: "How to move a person safely.", durationMinutes: 90 });
  });

  it("says in words what's wrong with the length", () => {
    const message = (value: unknown) => moduleSchema.safeParse({ ...good, durationMinutes: value }).error?.issues[0]?.message;
    expect(message("4")).toBe("A training takes at least 5 minutes.");
    expect(message("601")).toBe("A training can be at most 10 hours (600 minutes).");
    expect(message("12.5")).toBe("Use whole minutes.");
    expect(message("abc")).toBe("Enter the length in minutes.");
  });

  it("needs a title and a description", () => {
    expect(moduleSchema.safeParse({ ...good, title: "A" }).success).toBe(false);
    expect(moduleSchema.safeParse({ ...good, description: "   " }).success).toBe(false);
  });

  it("takes one change on an edit – the on/off switch included – but not an empty or mistyped one", () => {
    expect(moduleUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(moduleUpdateSchema.safeParse({ durationMinutes: 45 }).success).toBe(true);
    expect(moduleUpdateSchema.safeParse({}).success).toBe(false);
    expect(moduleUpdateSchema.safeParse({ isActive: "no" }).success).toBe(false);
    expect(moduleUpdateSchema.parse({ isActive: true, unknown: 1 })).toEqual({ isActive: true });
  });
});

describe("assign check", () => {
  it("needs a trainee, a training and a time, each with its own message", () => {
    const result = assignSchema.safeParse({ traineeId: "", moduleId: "", scheduledFor: "" });
    const messages = Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]));
    expect(messages).toEqual({ traineeId: "Choose a trainee.", moduleId: "Choose a training.", scheduledFor: "Choose a date and time." });
  });

  it("accepts a filled-in form", () => {
    expect(assignSchema.safeParse({ traineeId: "t1", moduleId: "m1", scheduledFor: "2026-12-10T10:00" }).success).toBe(true);
  });
});
