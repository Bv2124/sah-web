import { describe, expect, it } from "vitest";
import { fileNameFrom } from "../download";
import {
  cookieValue,
  decodeNote,
  encodeNote,
  handoffCookieName,
  handoffTokenFrom,
  newHandoffToken,
  withHandoff,
  withNote,
} from "../handoff";

describe("the token and the address", () => {
  it("makes a letters-and-digits token and names the note's cookie after it", () => {
    const token = newHandoffToken();
    expect(token).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(handoffCookieName(token)).toBe(`sah_dl_${token}`);
  });

  it("adds the hand-off to the address, keeping the page's own filters", () => {
    const url = withHandoff("/downloads/services?tab=completed&format=pdf", "abcd1234abcd");
    const params = new URL(url, "http://portal.test").searchParams;
    expect(params.get("tab")).toBe("completed");
    expect(params.get("format")).toBe("pdf");
    expect(handoffTokenFrom(params)).toBe("abcd1234abcd");
  });

  it("ignores a token that isn't plain letters and digits, or without delivery=file", () => {
    expect(handoffTokenFrom(new URLSearchParams("delivery=file&token=a;b=c"))).toBeNull();
    expect(handoffTokenFrom(new URLSearchParams("delivery=file&token=short"))).toBeNull();
    expect(handoffTokenFrom(new URLSearchParams("token=abcd1234abcd"))).toBeNull();
    expect(handoffTokenFrom(new URLSearchParams("delivery=file"))).toBeNull();
  });
});

describe("the note", () => {
  it("round-trips a success and a refusal – including words with commas, semicolons and non-English letters", () => {
    const ok = { status: "ok", total: 12345, included: 5000, fileName: "सेवा; list, 1.pdf" } as const;
    expect(decodeNote(encodeNote(ok))).toEqual(ok);
    const refused = { status: "error", http: 400, code: "EXPORT_TOO_LARGE", message: "Too many rows (12,345); narrow the filters, then try again." } as const;
    const encoded = encodeNote(refused);
    expect(encoded).not.toMatch(/[;,\s]/); // safe as a cookie value
    expect(decodeNote(encoded)).toEqual(refused);
  });

  it("reads an unreadable note as an error rather than waiting for ever", () => {
    expect(decodeNote("garbage")).toEqual({ status: "error", http: 500, code: null, message: null });
  });

  it("finds one cookie among others", () => {
    expect(cookieValue("a=1; sah_dl_x=status%3Dok; b=2", "sah_dl_x")).toBe("status%3Dok");
    expect(cookieValue("a=1", "sah_dl_x")).toBeNull();
    expect(cookieValue("", "sah_dl_x")).toBeNull();
  });
});

describe("withNote", () => {
  const options = { secure: true, fileNameFrom };
  const setCookie = (response: Response) => response.headers.get("set-cookie") ?? "";
  const noteIn = (response: Response) => {
    const header = setCookie(response);
    const value = header.slice(header.indexOf("=") + 1, header.indexOf(";"));
    return decodeNote(decodeURIComponent(value) === value ? value : value);
  };

  it("lets a good file through untouched, with the file name and row counts in the note", async () => {
    const file = new Response("rows", {
      status: 200,
      headers: { "content-disposition": 'attachment; filename="sah-services.csv"', "x-total-rows": "120", "x-rows-included": "120" },
    });
    const response = await withNote(file, "abcd1234abcd", options);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("rows");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="sah-services.csv"');
    expect(setCookie(response)).toContain("Path=/downloads");
    expect(setCookie(response)).toContain("Secure");
    expect(setCookie(response)).toContain("SameSite=Lax");
    expect(noteIn(response)).toEqual({ status: "ok", total: 120, included: 120, fileName: "sah-services.csv" });
  });

  it("turns a refusal into an empty 204 (nothing is saved, the page stays) with the words in the note", async () => {
    const refusal = Response.json({ error: { code: "RATE_LIMITED", message: "Too many downloads. Please wait a moment." } }, { status: 429 });
    const response = await withNote(refusal, "abcd1234abcd", { ...options, secure: false });
    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(setCookie(response)).not.toContain("Secure");
    expect(noteIn(response)).toEqual({ status: "error", http: 429, code: "RATE_LIMITED", message: "Too many downloads. Please wait a moment." });
  });

  it("prefers a field's message, as the menu's toasts do", async () => {
    const refusal = Response.json({ error: { code: "VALIDATION_ERROR", message: "Please check.", fields: { format: "Choose CSV." } } }, { status: 400 });
    expect(noteIn(await withNote(refusal, "abcd1234abcd", options))).toMatchObject({ http: 400, message: "Choose CSV." });
  });

  it("notes a refusal that sent no JSON, and keeps a redirect a redirect", async () => {
    const proxyPage = new Response("<html>Bad gateway</html>", { status: 502 });
    expect(noteIn(await withNote(proxyPage, "abcd1234abcd", options))).toEqual({ status: "error", http: 502, code: null, message: null });

    const redirect = new Response(null, { status: 307, headers: { location: "/api/session/refresh?next=%2Fdownloads%2Fservices" } });
    const kept = await withNote(redirect, "abcd1234abcd", options);
    expect(kept.status).toBe(307);
    expect(kept.headers.get("set-cookie")).toBeNull();
  });
});
