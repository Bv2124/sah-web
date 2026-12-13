import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API, apiError, mockFetch, sentToApi } from "../../../tests/helpers";
import { openApiDownload } from "../api-core";
import { ApiError } from "../api-error";

beforeEach(() => {
  vi.stubEnv("API_URL", API);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const csv = (text: string) => new Response(text, { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } });

/** A fetch that answers only when told to, and fails the way fetch does when its signal fires. */
function pendingFetch() {
  const mock = vi.fn<typeof fetch>(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("openApiDownload", () => {
  it("hands back the API's response unread, so its body can be passed on", async () => {
    const fetch = mockFetch(csv("﻿Service,Status\r\nSAH-000001,Completed\r\n"));
    const response = await openApiDownload("/reports/export", { token: "tok", query: { type: "services", q: "", status: "COMPLETED" } });

    expect(response.bodyUsed).toBe(false);
    // Read as bytes: response.text() would drop the byte-order mark, which Excel needs to see.
    expect(Buffer.from(await response.arrayBuffer()).toString("utf8")).toBe("﻿Service,Status\r\nSAH-000001,Completed\r\n");
    const sent = sentToApi(fetch);
    expect(sent.url).toBe("http://api.test/api/reports/export?type=services&status=COMPLETED");
    expect(sent.method).toBe("GET");
    expect(sent.headers.get("authorization")).toBe("Bearer tok");
    expect((fetch.mock.calls[0]?.[1] as RequestInit).cache).toBe("no-store");
  });

  it("throws the API's refusal as an ApiError", async () => {
    mockFetch(apiError(400, "VALIDATION_ERROR", "Choose services, payments or payouts.", { fields: { type: "Choose services, payments or payouts." } }));
    const error = await openApiDownload("/reports/export").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR", fields: { type: "Choose services, payments or payouts." } });
  });

  it("says the API can't be reached when the call fails", async () => {
    mockFetch(new TypeError("fetch failed"));
    await expect(openApiDownload("/reports/export")).rejects.toMatchObject({ status: 503, code: "API_UNREACHABLE" });
  });

  it("gives up when the API doesn't start answering in time", async () => {
    pendingFetch();
    await expect(openApiDownload("/reports/export", { timeoutMs: 10 })).rejects.toMatchObject({ code: "API_UNREACHABLE" });
  });

  it("stops when the browser cancels the download", async () => {
    pendingFetch();
    const browser = new AbortController();
    const download = openApiDownload("/reports/export", { signal: browser.signal });
    browser.abort();
    await expect(download).rejects.toMatchObject({ code: "API_UNREACHABLE" });
  });

  it("lets a slow file take as long as it needs once it has started", async () => {
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(new TextEncoder().encode("Service\r\n"));
        await new Promise((resolve) => setTimeout(resolve, 40));
        controller.enqueue(new TextEncoder().encode("SAH-000001\r\n"));
        controller.close();
      },
    });
    mockFetch(new Response(body, { status: 200, headers: { "content-type": "text/csv" } }));
    const response = await openApiDownload("/reports/export", { timeoutMs: 10 });
    await expect(response.text()).resolves.toBe("Service\r\nSAH-000001\r\n");
  });
});
