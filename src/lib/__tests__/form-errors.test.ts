import { describe, expect, it } from "vitest";
import { dialogMessage, splitFieldErrors } from "../form-errors";

const FIELDS = ["name", "email"] as const;

describe("splitFieldErrors", () => {
  it("puts each message on its field, and says nothing on top when the fields say it all", () => {
    const error = { code: "VALIDATION_ERROR", message: "Please check the highlighted details.", fields: { email: "An account with this email already exists." } };
    expect(splitFieldErrors(error, FIELDS)).toEqual({ fields: { email: "An account with this email already exists." }, formMessage: null });
  });

  it("shows the message on top when it isn't about a field", () => {
    const error = { code: "HAS_ACTIVE_SERVICES", message: "Asha leads 1 service that isn't finished yet. Give it to someone else first." };
    expect(splitFieldErrors(error, FIELDS)).toEqual({ fields: {}, formMessage: error.message });
  });

  it("moves a message for a field the form doesn't have to the top, instead of losing it", () => {
    const error = { code: "VALIDATION_ERROR", message: "Please check the highlighted details.", fields: { role: "Roles can only be changed to or from Coordinator.", name: "Enter their full name." } };
    expect(splitFieldErrors(error, FIELDS)).toEqual({
      fields: { name: "Enter their full name." },
      formMessage: "Roles can only be changed to or from Coordinator.",
    });
  });

  it("keeps the generic message when a validation error names no field at all", () => {
    expect(splitFieldErrors({ code: "VALIDATION_ERROR", message: "Please check the highlighted details." }, FIELDS).formMessage).toBe(
      "Please check the highlighted details.",
    );
  });
});

describe("dialogMessage", () => {
  it("shows the API's field message in a dialog that has no fields", () => {
    const error = {
      code: "VALIDATION_ERROR",
      message: "Please check the highlighted details.",
      fields: { isActive: "Keep at least one administrator switched on." },
    };
    expect(dialogMessage(error)).toBe("Keep at least one administrator switched on.");
  });

  it("falls back to the message when there is no field message", () => {
    expect(dialogMessage({ code: "HAS_ACTIVE_SERVICES", message: "Asha leads 1 service that isn't finished yet." })).toBe(
      "Asha leads 1 service that isn't finished yet.",
    );
  });
});
