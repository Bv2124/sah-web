import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-error";
import { person, request } from "../../../../../tests/helpers";
import { META } from "@/features/downloads/__tests__/meta-fixture";

// The route checks who is asking, reads the page's address with the list's own parser and streams the API's file on.
// The session, the API call and GET /api/meta are stand-ins here; the lists' own mapping is tested in lists.test.ts.
vi.mock("@/lib/session", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiDownload: vi.fn() }));
vi.mock("@/lib/meta", () => ({ getMeta: vi.fn(async () => META) }));

const { getCurrentUser } = await import("@/lib/session");
const { apiDownload } = await import("@/lib/api");
const { GET } = await import("../[list]/route");
const signedIn = vi.mocked(getCurrentUser);
const download = vi.mocked(apiDownload);

const call = (list: string, search = "") => GET(request(`/downloads/${list}${search}`), { params: Promise.resolve({ list }) });

const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string; message: string; fields?: Record<string, string> } }).error;

const PDF_HEADERS = {
  "content-type": "application/pdf",
  "content-disposition": 'attachment; filename="sah-services-2026-12-11-1405.pdf"',
  "cache-control": "no-store",
  "x-total-rows": "12345",
  "x-rows-included": "5000",
  "set-cookie": "not=for-the-browser",
};

beforeEach(() => {
  signedIn.mockReset().mockResolvedValue(person({ role: "COORDINATOR" }));
  download.mockReset();
});

describe("GET /downloads/<list> refusals (JSON, never a redirect)", () => {
  it("401 when signed out", async () => {
    signedIn.mockResolvedValue(null);
    const response = await call("services");
    expect(response.status).toBe(401);
    expect(await errorOf(response)).toMatchObject({ code: "UNAUTHENTICATED", message: "Your session has ended. Sign in again to download." });
    expect(download).not.toHaveBeenCalled();
  });

  it("403 for a download another website started, before anything is asked of the API", async () => {
    const fromElsewhere: Record<string, string>[] = [
      { "sec-fetch-site": "cross-site" },
      { "sec-fetch-site": "same-site" },
      { origin: "https://evil.test" },
    ];
    for (const headers of fromElsewhere) {
      const response = await GET(request("/downloads/services?format=pdf", { headers }), { params: Promise.resolve({ list: "services" }) });
      expect(response.status, JSON.stringify(headers)).toBe(403);
      expect(await errorOf(response)).toMatchObject({ code: "FORBIDDEN", message: "This request didn't come from the S@H portal." });
    }
    expect(signedIn).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();

    // The portal's own Download menu (same origin) and an address typed into the browser ("none") still work.
    download.mockResolvedValue(new Response("x"));
    for (const site of ["same-origin", "none"]) {
      const response = await GET(request("/downloads/services", { headers: { "sec-fetch-site": site } }), { params: Promise.resolve({ list: "services" }) });
      expect(response.status, site).toBe(200);
    }
  });

  it("403 for anyone who isn't staff", async () => {
    for (const role of ["CLIENT", "TECHNICIAN", "TRAINEE"] as const) {
      signedIn.mockResolvedValue(person({ role }));
      const response = await call("services");
      expect(response.status, role).toBe(403);
      expect((await errorOf(response)).code).toBe("FORBIDDEN");
    }
    expect(download).not.toHaveBeenCalled();
  });

  it("404 for a list that doesn't exist", async () => {
    for (const list of ["invoices", "payouts", "toString"]) {
      const response = await call(list);
      expect(response.status, list).toBe(404);
      expect((await errorOf(response)).code).toBe("NOT_FOUND");
    }
    expect(download).not.toHaveBeenCalled();
  });

  it("400 for a format it doesn't know, or the JSON table without its purpose", async () => {
    const unknown = await call("services", "?format=exe");
    expect(unknown.status).toBe(400);
    expect(await errorOf(unknown)).toMatchObject({ code: "VALIDATION_ERROR", fields: { format: "Choose CSV, Excel, PDF, Word or JSON." } });

    const json = await call("services", "?format=json");
    expect(json.status).toBe(400);
    expect((await errorOf(json)).fields).toHaveProperty("purpose");

    const tooMany = await call("services", "?format=json&purpose=image&limit=500");
    expect(tooMany.status).toBe(400);
    expect((await errorOf(tooMany)).fields).toHaveProperty("limit");
    expect(download).not.toHaveBeenCalled();
  });
});

describe("GET /downloads/<list> files", () => {
  it("asks the API for the list with the page's filters, and passes the file on unread with its headers", async () => {
    let pulled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled = true;
        controller.enqueue(new TextEncoder().encode("%PDF-"));
        controller.close();
      },
    }, { highWaterMark: 0 }); // no reading ahead: the stream is pulled only when someone reads it
    download.mockResolvedValue(new Response(body, { headers: PDF_HEADERS }));

    const incoming = request("/downloads/services?format=pdf&tab=completed&q=Demo&cursor=abc&export=failed");
    const response = await GET(incoming, { params: Promise.resolve({ list: "services" }) });

    const [path, options] = download.mock.calls[0]!;
    expect(path).toBe("/reports/export");
    expect(options.query).toMatchObject({ type: "services", format: "pdf", scope: "past", status: "COMPLETED", q: "Demo" });
    expect(options.query).not.toHaveProperty("cursor");
    expect(options.signal).toBe(incoming.signal);

    expect(response.status).toBe(200);
    expect(response.body).toBe(body); // the very stream the API sent – the portal never reads it
    expect(pulled).toBe(false);
    for (const name of ["content-type", "content-disposition", "cache-control", "x-total-rows", "x-rows-included"] as const) {
      expect(response.headers.get(name), name).toBe(PDF_HEADERS[name]);
    }
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await response.text()).toBe("%PDF-");
  });

  it("sends a CSV when no format is named, and the image's JSON table with its purpose and rows", async () => {
    download.mockResolvedValue(new Response("x"));
    await call("training", "?show=off");
    expect(download.mock.calls[0]![1].query).toMatchObject({ type: "training", format: "csv", isActive: false });

    await call("requests", "?format=json&purpose=image&limit=50");
    expect(download.mock.calls[1]![1].query).toMatchObject({ type: "requests", format: "json", purpose: "image", limit: 50 });
  });

  it("picks payouts from the payments page's view", async () => {
    download.mockResolvedValue(new Response("x"));
    await call("payments", "?view=payouts&format=xlsx");
    expect(download.mock.calls[0]![1].query).toMatchObject({ type: "payouts", format: "xlsx" });
  });

  it("keeps the API's own refusal, its status and its words", async () => {
    download.mockRejectedValue(new ApiError(429, "RATE_LIMITED", "You already have two downloads on the way. Please wait for one to finish."));
    const busy = await call("services", "?format=pdf");
    expect(busy.status).toBe(429);
    expect(await errorOf(busy)).toEqual({
      code: "RATE_LIMITED",
      message: "You already have two downloads on the way. Please wait for one to finish.",
    });

    download.mockRejectedValue(new ApiError(401, "UNAUTHENTICATED", "Please sign in again."));
    expect((await call("services")).status).toBe(401);
  });

  it("answers a portal bug with a plain 500, not a crash", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    download.mockRejectedValue(new TypeError("boom"));
    const response = await call("services");
    expect(response.status).toBe(500);
    expect((await errorOf(response)).code).toBe("SERVER_ERROR");
  });
});

describe("GET /downloads/<list> for the browser's own download (delivery=file)", () => {
  const TOKEN = "abcd1234abcd5678";
  const handoff = (rest = "") => `?format=pdf&delivery=file&token=${TOKEN}${rest}`;
  const noteCookie = (response: Response) => response.headers.get("set-cookie") ?? "";

  it("sends the file on untouched and leaves the file name and row counts in a note", async () => {
    download.mockResolvedValue(new Response("pdf bytes", { status: 200, headers: PDF_HEADERS }));
    const response = await call("services", handoff());
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("pdf bytes");
    const cookie = noteCookie(response);
    expect(cookie).toContain(`sah_dl_${TOKEN}=`);
    expect(cookie).toContain("Path=/downloads");
    expect(decodeURIComponent(cookie)).toContain("total=12345");
    expect(decodeURIComponent(cookie)).toContain("file=sah-services-2026-12-11-1405.pdf");
  });

  it("answers a refusal with an empty 204 – nothing is saved – and the words in the note", async () => {
    download.mockRejectedValue(new ApiError(400, "EXPORT_TOO_LARGE", "This list is too big to export. Narrow the filters."));
    const response = await call("services", handoff());
    expect(response.status).toBe(204);
    const cookie = decodeURIComponent(noteCookie(response)).replace(/\+/g, " ");
    expect(cookie).toContain("status=error");
    expect(cookie).toContain("http=400");
    expect(cookie).toContain("message=This list is too big to export. Narrow the filters.");
  });

  it("does the same for the portal's own refusals (not staff)", async () => {
    signedIn.mockResolvedValue(person({ role: "CLIENT" }));
    const response = await call("services", handoff());
    expect(response.status).toBe(204);
    expect(decodeURIComponent(noteCookie(response))).toContain("http=403");
  });

  it("leaves the plain JSON answers alone when there is no token (the share image's fetch)", async () => {
    download.mockRejectedValue(new ApiError(429, "RATE_LIMITED", "Busy."));
    const response = await call("services", "?format=pdf");
    expect(response.status).toBe(429);
    expect(noteCookie(response)).toBe("");
  });

  it("ignores a malformed token", async () => {
    download.mockResolvedValue(new Response("x", { status: 200, headers: PDF_HEADERS }));
    const response = await call("services", "?format=pdf&delivery=file&token=a;b");
    expect(noteCookie(response)).toBe("");
  });
});
