import type { Actor, WorldSnapshot } from "./types.js";

type RoleView = Pick<WorldSnapshot, "tickets" | "orders" | "returns" | "refunds" | "inventory">;

/** Only the harness may read a full snapshot. Actor IDs simulate roles locally. */
export function viewForActor(snapshot: WorldSnapshot, actor: Actor): RoleView {
  const registered = snapshot.actors.find(a => a.id === actor.id && a.role === actor.role);
  if (!registered) throw new Error("Actor is outside the world roster");
  const { tickets, orders, returns, refunds, inventory } = snapshot;
  switch (registered.role) {
    case "support_agent":
    case "supervisor":
      return structuredClone({ tickets, orders, returns, refunds, inventory });
    case "warehouse_clerk":
      return structuredClone({ inventory, returns, tickets: [], orders: [], refunds: [] });
    case "customer": {
      const own = orders.filter(o => o.customerId === registered.id);
      const ids = new Set(own.map(o => o.id));
      return structuredClone({
        tickets: tickets.filter(t => t.customerId === registered.id && ids.has(t.orderId))
          .map(({ supervisorDecision, ...ticket }) => ({
            ...ticket, messages: ticket.messages.filter(m => !m.internal),
          })),
        orders: own,
        returns: returns.filter(r => ids.has(r.orderId)),
        refunds: refunds.filter(r => ids.has(r.orderId)),
        inventory: [],
      });
    }
  }
}
