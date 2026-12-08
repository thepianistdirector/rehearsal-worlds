export * from "./domain/types.js";
export * from "./domain/clock.js";
export * from "./domain/prng.js";
export * from "./domain/world.js";
export * from "./scenarios/customer-return/policy.js";
export * from "./scenarios/customer-return/fixtures.js";

import { RehearsalWorld } from "./domain/world.js";

export function createCustomerReturnWorld(seed = "default-seed"): RehearsalWorld {
  return new RehearsalWorld(seed);
}
