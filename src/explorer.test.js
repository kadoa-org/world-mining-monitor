import { expect, test } from "bun:test";
import { filterRecords, NO_FILTERS, withChange } from "./explorer";

const record = (overrides = {}) => ({
  id: 1, company: "Example Mining", mine_id: null, operation: null, commodity: "copper", product_form: null,
  metric: "production", period: "Q1 2026", value: 100, unit: "kt", basis: "consolidated", ...overrides,
});
const current = () => record({ period: "Q2 2026", value: 110 });
const change = (...records) => withChange([...records, current()]).at(-1).change;

test("compares a figure with the same series one period earlier", () => {
  expect(change(record())).toBeCloseTo(10);
  expect(change(record(), record({ company: "Other Mining", value: 200 }))).toBeCloseTo(10);
});

test.each([
  { company: "Other Mining" }, { basis: "attributable" }, { unit: "t" }, { product_form: "concentrate" }, { value: 0 },
])("leaves the change unknown without a comparable predecessor: %j", (overrides) => {
  expect(change(record(overrides))).toBeNull();
});

test("filters by every field and by text", () => {
  const rows = [record(), record({ company: "Other Mining", commodity: "gold" }), record({ metric: "sales" })];
  expect(filterRecords(rows, NO_FILTERS)).toHaveLength(2);
  expect(filterRecords(rows, { ...NO_FILTERS, metric: "" })).toHaveLength(3);
  expect(filterRecords(rows, { ...NO_FILTERS, search: "other" })).toEqual([rows[1]]);
});
