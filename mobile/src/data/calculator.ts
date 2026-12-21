// Values use minor units. Multiplication and division take a whole-number factor.
// Divide using the remainder, rounding half up to one minor unit.
export function calculate(left: number, op: "+" | "−" | "×" | "÷", right: number) {
  if (![left, right].every((x) => Number.isSafeInteger(x) && x >= 0)) return null;
  let value: number;
  switch (op) {
    case "+":
      value = left + right;
      break;
    case "−":
      value = left - right;
      break;
    case "×":
      value = left * right;
      break;
    case "÷": {
      if (!right) return null;
      const remainder = left % right;
      value = (left - remainder) / right + Number(remainder >= right - remainder);
    }
  }
  return Number.isSafeInteger(value) && value >= 0 && value < 1e15 ? value : null;
}
