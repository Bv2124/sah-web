import { describe, expect, it } from "vitest";
import { tileSettings } from "../components/map/tiles";

describe("tileSettings", () => {
  it("uses OpenStreetMap, with its credit line, when nothing is set", () => {
    const tiles = tileSettings(undefined, undefined);
    expect(tiles.url).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(tiles.attribution).toContain("OpenStreetMap</a> contributors");
  });

  it("treats blank values as not set", () => {
    expect(tileSettings("  ", " ")).toEqual(tileSettings(undefined, undefined));
  });

  it("uses another provider's address and credit line when they are given", () => {
    const tiles = tileSettings(" https://tiles.example.test/{z}/{x}/{y}.png ", "© Example Maps");
    expect(tiles).toEqual({ url: "https://tiles.example.test/{z}/{x}/{y}.png", attribution: "© Example Maps" });
  });

  it("keeps the OpenStreetMap credit when only the address changes (most providers draw OpenStreetMap data)", () => {
    expect(tileSettings("https://tiles.example.test/{z}/{x}/{y}.png", undefined).attribution).toContain("OpenStreetMap");
  });

  it("shows a custom credit line as text, never as HTML", () => {
    const tiles = tileSettings(undefined, `<img src=x onerror="alert(1)"> & Co's maps`);
    expect(tiles.attribution).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; Co&#39;s maps");
  });
});
