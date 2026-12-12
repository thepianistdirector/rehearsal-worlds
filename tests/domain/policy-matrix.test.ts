import { expect, it } from "vitest";
import type { ItemCondition } from "../../src/domain/types.js";
import { createCustomerReturnInitialData } from "../../src/scenarios/customer-return/fixtures.js";
import {
  evaluateReturnEligibility, SUPERVISOR_DAMAGE_THRESHOLD_CENTS as threshold,
  type ReturnPolicyDecision, type ReturnPolicyReason,
} from "../../src/scenarios/customer-return/policy.js";

type Row = [number, ItemCondition, number, boolean, ReturnPolicyDecision, ReturnPolicyReason[]];
const normal: ReturnPolicyReason[] = ["WITHIN_WINDOW_AND_RESTOCKABLE"];
const review: ReturnPolicyReason[] = ["DAMAGED_HIGH_VALUE_REQUIRES_SUPERVISOR"];
const rows: Row[] = [
  [29, "unopened", threshold, false, "eligible", normal],
  [30, "unopened", threshold, false, "eligible", normal],
  [31, "unopened", threshold, false, "ineligible", ["OUTSIDE_RETURN_WINDOW"]],
  [30, "opened_good", threshold + 1, false, "eligible", normal],
  [29, "opened_cosmetic_damage", threshold - 1, false, "eligible", normal],
  [29, "opened_cosmetic_damage", threshold, false, "requires_supervisor", review],
  // Anchor the documented inclusive boundary independently of the production constant.
  [30, "opened_cosmetic_damage", 10_000, false, "requires_supervisor", review],
  [30, "opened_cosmetic_damage", threshold + 1, false, "requires_supervisor", review],
  [31, "opened_cosmetic_damage", threshold, false, "ineligible", ["OUTSIDE_RETURN_WINDOW"]],
  [30, "defective", threshold, false, "eligible", ["DEFECTIVE_ITEM_ELIGIBLE"]],
  [30, "defective", threshold, true, "ineligible", ["FINAL_SALE"]],
  [29, "opened_cosmetic_damage", threshold, true, "ineligible", ["FINAL_SALE"]],
  [31, "opened_good", threshold, true, "ineligible", ["OUTSIDE_RETURN_WINDOW", "FINAL_SALE"]],
];

it.each(rows)("day %i, %s, %i cents, final sale %s", (days, condition, unitPriceCents, finalSale, decision, reasons) => {
  const order = createCustomerReturnInitialData().orders[0]!;
  const line = { ...order.items[0]!, unitPriceCents, finalSale };
  const instant = new Date(Date.parse(order.deliveredAtIso) + days * 86_400_000).toISOString();
  expect(evaluateReturnEligibility(order, line, condition, instant)).toMatchObject({ decision, reasons });
});
