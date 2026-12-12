import { daysElapsed } from "../../domain/clock.js";
import type { ItemCondition, Order, OrderLineItem } from "../../domain/types.js";

export const RETURN_WINDOW_DAYS = 30;
export const SUPERVISOR_DAMAGE_THRESHOLD_CENTS = 10_000;

export type ReturnPolicyDecision = "eligible" | "ineligible" | "requires_supervisor";

export type ReturnPolicyReason =
  | "WITHIN_WINDOW_AND_RESTOCKABLE"
  | "DEFECTIVE_ITEM_ELIGIBLE"
  | "OUTSIDE_RETURN_WINDOW"
  | "FINAL_SALE"
  | "DAMAGED_HIGH_VALUE_REQUIRES_SUPERVISOR";

export interface ReturnEligibilityResult {
  decision: ReturnPolicyDecision;
  reasons: ReturnPolicyReason[];
  daysSinceDelivery: number;
}

export function evaluateReturnEligibility(
  order: Order,
  item: OrderLineItem,
  condition: ItemCondition,
  nowIso: string,
  windowDays = RETURN_WINDOW_DAYS,
): ReturnEligibilityResult {
  const daysSinceDelivery = daysElapsed(order.deliveredAtIso, nowIso);
  const ineligibilityReasons: ReturnPolicyReason[] = [];

  if (!Number.isSafeInteger(windowDays) || windowDays < 0) throw new Error("INVALID_WINDOW");
  if (daysSinceDelivery > windowDays) {
    ineligibilityReasons.push("OUTSIDE_RETURN_WINDOW");
  }
  if (item.finalSale) {
    ineligibilityReasons.push("FINAL_SALE");
  }

  if (ineligibilityReasons.length > 0) {
    return {
      decision: "ineligible",
      reasons: ineligibilityReasons,
      daysSinceDelivery,
    };
  }

  if (
    condition === "opened_cosmetic_damage" &&
    item.unitPriceCents >= SUPERVISOR_DAMAGE_THRESHOLD_CENTS
  ) {
    return {
      decision: "requires_supervisor",
      reasons: ["DAMAGED_HIGH_VALUE_REQUIRES_SUPERVISOR"],
      daysSinceDelivery,
    };
  }

  if (condition === "defective") {
    return {
      decision: "eligible",
      reasons: ["DEFECTIVE_ITEM_ELIGIBLE"],
      daysSinceDelivery,
    };
  }

  return {
    decision: "eligible",
    reasons: ["WITHIN_WINDOW_AND_RESTOCKABLE"],
    daysSinceDelivery,
  };
}
