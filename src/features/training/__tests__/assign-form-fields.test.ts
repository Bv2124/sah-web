// The assign-training form must show every API message: one about the trainee (no input on this form) goes on top.
import { describe, expect, it } from "vitest";
import { splitFieldErrors } from "@/lib/form-errors";
import { FIELDS } from "../components/assign-training-form";

describe("AssignTrainingForm field errors", () => {
  it("shows the API's trainee message at the top of the form", () => {
    const { fields, formMessage } = splitFieldErrors(
      {
        code: "VALIDATION_ERROR",
        message: "Please check the highlighted details.",
        fields: { traineeId: "Choose a trainee whose account is active." },
      },
      FIELDS,
    );
    expect(fields).not.toHaveProperty("traineeId");
    expect(formMessage).toContain("Choose a trainee whose account is active.");
  });

  it("still puts module and date messages next to their inputs", () => {
    const { fields } = splitFieldErrors(
      { code: "VALIDATION_ERROR", message: "Please check the highlighted details.", fields: { moduleId: "Choose a module." } },
      FIELDS,
    );
    expect(fields).toEqual({ moduleId: "Choose a module." });
  });
});
