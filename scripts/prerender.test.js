import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderHead, updateLedger } from "./prerender.mjs";

const template = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const page = { path: "/mine/a", title: "A & B $1", description: 'Says "hi"', index: true };

test("the head carries the page's own title, address and robots rule", () => {
  const html = renderHead(template, page);
  expect(html).toContain("<title>A &amp; B $1</title>");
  expect(html).toContain('<link rel="canonical" href="https://www.kadoa.com/mining/mine/a"');
  expect(html).toContain('<meta property="og:description" content="Says &quot;hi&quot;"');
  expect(html).toContain('<meta name="robots" content="index, follow');
  expect(html).toContain('src="/mining/visit.js"');
  expect(html).not.toContain("application/ld+json");
  expect(renderHead(template, { ...page, index: false })).toContain('<meta name="robots" content="noindex, follow"');
});

describe("updateLedger", () => {
  const ledger = { "/a": { hash: "1", changed: "2026-01-01" }, "/b": { hash: "2", changed: "2026-01-01" } };
  test("a date moves only when the page's data does", () => {
    expect(updateLedger(ledger, [{ path: "/a", hash: "1" }, { path: "/b", hash: "3" }], new Map(), "2026-02-02")).toEqual({
      "/a": { hash: "1", changed: "2026-01-01" }, "/b": { hash: "3", changed: "2026-02-02" },
    });
  });
  test("a published page cannot vanish without a redirect", () => {
    const pages = [{ path: "/a", hash: "1" }];
    expect(() => updateLedger(ledger, pages, new Map(), "2026-02-02")).toThrow("/b");
    expect(Object.keys(updateLedger(ledger, pages, new Map([["/b", "/a"]]), "2026-02-02"))).toEqual(["/a"]);
    expect(() => updateLedger(ledger, pages, new Map([["/b", "/c"]]), "2026-02-02")).toThrow("/b to /c");
  });
});
