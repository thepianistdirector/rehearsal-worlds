export * from "./domain/types.js";
export * from "./domain/clock.js";
export * from "./domain/prng.js";
export * from "./domain/world.js";
export * from "./scenarios/customer-return/policy.js";
export * from "./scenarios/customer-return/fixtures.js";
export * from "./server/http.js";

import { RehearsalWorld } from "./domain/world.js";
import { CUSTOMER_RETURN_WORLD_VERSION } from "./scenarios/customer-return/fixtures.js";

export function createCustomerReturnWorld(
  seed: string,
  worldVersion = CUSTOMER_RETURN_WORLD_VERSION,
): RehearsalWorld {
  return new RehearsalWorld(seed, worldVersion);
}
