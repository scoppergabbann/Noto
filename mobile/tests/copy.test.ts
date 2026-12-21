import { formatMoney } from "../src/ui/copy";
import { calculate } from "../src/data/calculator";

it("rounds half up in minor units and rejects invalid calculator results", () => {
  expect(calculate(5, "÷", 2)).toBe(3);
  expect(calculate(7, "÷", 3)).toBe(2);
  expect(calculate(5, "÷", 0)).toBeNull();
  expect(calculate(5, "−", 6)).toBeNull();
  expect(calculate(1e14, "×", 100)).toBeNull();
});

it("formats integer rupiah and US cents without losing the last digit", () => {
  expect(formatMoney(123456789012345, "IDR", "id")).toMatch(/123\.456\.789\.012\.345$/);
  expect(formatMoney(123456789012345, "USD", "en")).toBe("$1,234,567,890,123.45");
  expect(formatMoney(-5, "USD", "id")).toMatch(/^-.*0,05$/);
  expect(formatMoney(28000000, "IDR", "en")).toBe("Rp28.000.000");
  expect(formatMoney(-28000000, "IDR", "id")).toBe("-Rp28.000.000");
  expect(formatMoney(0, "IDR", "en")).toBe("Rp0");
  expect(() => formatMoney(0.1, "USD", "en")).toThrow(RangeError);
});
