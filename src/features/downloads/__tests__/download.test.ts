import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DownloadProblem,
  GENERIC_TROUBLE,
  SERVER_TROUBLE,
  SESSION_ENDED,
  TOO_MANY,
  UNREACHABLE,
  downloadUrl,
  fileNameFrom,
  problemFor,
  requestDownload,
  rowCountsFrom,
  rowsInWords,
  savedInWords,
} from "../download";

afterEach(() => vi.unstubAllGlobals());

describe("downloadUrl", () => {
  it("keeps the page's own tab and filters and adds the file wanted", () => {
    const url = downloadUrl("services", "?tab=completed&q=Ravi%20K", { format: "pdf" });
    const parsed = new URL(url, "http://portal.test");
    expect(parsed.pathname).toBe("/downloads/services");
    expect(parsed.searchParams.get("tab")).toBe("completed");
    expect(parsed.searchParams.get("q")).toBe("Ravi K");
    expect(parsed.searchParams.get("format")).toBe("pdf");
  });

  it("lets the file's settings win over a same-named page value", () => {
    const parsed = new URL(downloadUrl("requests", "format=csv&limit=3", { format: "json", purpose: "image", limit: 50 }), "http://portal.test");
    expect(parsed.searchParams.getAll("format")).toEqual(["json"]);
    expect(parsed.searchParams.get("purpose")).toBe("image");
    expect(parsed.searchParams.get("limit")).toBe("50");
  });
});

describe("fileNameFrom", () => {
  it("reads a quoted, a bare and an escaped file name", () => {
    expect(fileNameFrom('attachment; filename="sah-services-2026-12-11-1405.pdf"')).toBe("sah-services-2026-12-11-1405.pdf");
    expect(fileNameFrom("attachment; filename=sah-people.csv")).toBe("sah-people.csv");
    expect(fileNameFrom('attachment; filename="a \\"b\\".csv"')).toBe('a "b".csv');
  });

  it("prefers filename* (UTF-8) over the plain name, whichever comes first", () => {
    expect(fileNameFrom("attachment; filename=\"plain.csv\"; filename*=UTF-8''%E0%A4%B8%E0%A5%87%E0%A4%B5%E0%A4%BE.csv")).toBe("सेवा.csv");
    expect(fileNameFrom("attachment; filename*=utf-8''sah%20list.xlsx; filename=\"plain.xlsx\"")).toBe("sah list.xlsx");
  });

  it("falls back to the plain name when filename* is broken or not UTF-8", () => {
    expect(fileNameFrom("attachment; filename*=UTF-8''%E0%A4; filename=\"plain.csv\"")).toBe("plain.csv");
    expect(fileNameFrom("attachment; filename*=iso-8859-1''x.csv; filename=\"plain.csv\"")).toBe("plain.csv");
  });

  it("never names a folder, and gives null when there is no usable name", () => {
    expect(fileNameFrom('attachment; filename="../../evil.csv"')).toBe("..-..-evil.csv");
    expect(fileNameFrom(null)).toBeNull();
    expect(fileNameFrom("attachment")).toBeNull();
    expect(fileNameFrom('attachment; filename=""')).toBeNull();
  });
});

describe("problemFor", () => {
  it("says the session has ended on 401, with a way to sign in", () => {
    const problem = problemFor(401, { error: { code: "UNAUTHENTICATED", message: "Please sign in." } });
    expect(problem).toBeInstanceOf(DownloadProblem);
    expect(problem.message).toBe(SESSION_ENDED);
    expect(problem.signIn).toBe(true);
  });

  it("uses the server's own words – a field's first – for 400, 429 and 5xx", () => {
    expect(problemFor(400, { error: { message: "Please check the highlighted details.", fields: { format: "Choose CSV, Excel, PDF, Word or JSON." } } }).message).toBe(
      "Choose CSV, Excel, PDF, Word or JSON.",
    );
    expect(problemFor(429, { error: { message: "The server is busy making other files. Please try again in a moment." } }).message).toBe(
      "The server is busy making other files. Please try again in a moment.",
    );
    expect(problemFor(503, { error: { message: "We can't reach S@H right now." } }).signIn).toBe(false);
  });

  it("finds words of its own when the server sent none", () => {
    expect(problemFor(429, null).message).toBe(TOO_MANY);
    expect(problemFor(502, "<html>Bad gateway</html>").message).toBe(SERVER_TROUBLE);
    expect(problemFor(404, { error: { message: "   " } }).message).toBe(GENERIC_TROUBLE);
  });
});

describe("rows in words", () => {
  const headers = (values: Record<string, string>) => new Headers(values);

  it("reads the row counts, ignoring anything that isn't a whole number", () => {
    expect(rowCountsFrom(headers({ "x-total-rows": "12345", "x-rows-included": "5000" }))).toEqual({ total: 12345, included: 5000 });
    expect(rowCountsFrom(headers({ "x-total-rows": "-1", "x-rows-included": "lots" }))).toEqual({ total: null, included: null });
  });

  it("says how many rows, and when the file holds only the first ones", () => {
    expect(rowsInWords({ total: 120, included: null })).toBe("120 rows");
    expect(rowsInWords({ total: 1, included: 1 })).toBe("1 row");
    expect(rowsInWords({ total: 0, included: 0 })).toBe("no rows match these filters");
    expect(rowsInWords({ total: 12345, included: 5000 })).toBe("first 5,000 of 12,345 rows – use CSV or Excel for all");
    expect(rowsInWords({ total: null, included: 3 })).toBeNull();
  });

  it("puts the file name and rows on the toast's second line", () => {
    expect(savedInWords({ fileName: "sah-services.pdf", rows: { total: 120, included: 120 } })).toBe("sah-services.pdf · 120 rows");
    expect(savedInWords({ fileName: "sah-services.csv", rows: { total: null, included: null } })).toBe("sah-services.csv");
  });
});

describe("requestDownload", () => {
  const stub = (impl: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(impl));

  it("asks with the person's own cookies and never from a cache", async () => {
    const fetchMock = vi.fn(async () => new Response("x"));
    vi.stubGlobal("fetch", fetchMock);
    await requestDownload("/downloads/services?format=csv", new AbortController().signal);
    expect(fetchMock).toHaveBeenCalledWith("/downloads/services?format=csv", expect.objectContaining({ credentials: "same-origin", cache: "no-store" }));
  });

  it("turns a network failure into words, but lets a cancel through as it came", async () => {
    stub(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(requestDownload("/x", new AbortController().signal)).rejects.toThrow(UNREACHABLE);

    const controller = new AbortController();
    controller.abort("cancelled");
    const abort = new DOMException("Aborted", "AbortError");
    stub(async () => {
      throw abort;
    });
    await expect(requestDownload("/x", controller.signal)).rejects.toBe(abort);
  });

  it("turns a refusal into the server's words", async () => {
    stub(async () => Response.json({ error: { code: "FORBIDDEN", message: "Only admins and coordinators can download lists." } }, { status: 403 }));
    await expect(requestDownload("/x", new AbortController().signal)).rejects.toThrow("Only admins and coordinators can download lists.");
  });
});
