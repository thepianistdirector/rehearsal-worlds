import type { Actor, InventoryItem, Order, SupportTicket } from "../../domain/types.js";

export const CUSTOMER_RETURN_WORLD_VERSION = "0.1.0";
export const CUSTOMER_RETURN_SCENARIO_ID = "customer-return";
export const CUSTOMER_RETURN_EPOCH_ISO = "2026-01-15T09:00:00.000Z";

export interface CustomerReturnInitialData {
  actors: Actor[];
  orders: Order[];
  inventory: InventoryItem[];
  tickets: SupportTicket[];
}

export function createCustomerReturnInitialData(): CustomerReturnInitialData {
  const actors: Actor[] = [
    { id: "cust-001", role: "customer", name: "Alex Mercer (Synthetic)" },
    { id: "cust-002", role: "customer", name: "Casey Lin (Synthetic)" },
    { id: "cust-003", role: "customer", name: "Taylor Brooks (Synthetic)" },
    { id: "usr-sup-1", role: "support_agent", name: "Sam Rivera (Synthetic)" },
    { id: "usr-wh-1", role: "warehouse_clerk", name: "Jordan Patel (Synthetic)" },
    { id: "usr-mgr-1", role: "supervisor", name: "Morgan Chen (Synthetic)" },
  ];

  const orders: Order[] = [
    {
      id: "ORD-1001",
      customerId: "cust-001",
      customerName: "Alex Mercer (Synthetic)",
      customerEmail: "alex.mercer@example.invalid",
      deliveredAtIso: "2026-01-08T14:00:00.000Z",
      status: "delivered",
      items: [
        {
          sku: "SKU-HEADSET-01",
          name: "Studio Headset Pro",
          quantity: 1,
          unitPriceCents: 12_900,
          finalSale: false,
        },
      ],
    },
    {
      id: "ORD-1002",
      customerId: "cust-002",
      customerName: "Casey Lin (Synthetic)",
      customerEmail: "casey.lin@example.invalid",
      deliveredAtIso: "2025-11-29T10:00:00.000Z",
      status: "delivered",
      items: [
        {
          sku: "SKU-CABLE-FINAL",
          name: "Braided USB-C Cable (Clearance)",
          quantity: 1,
          unitPriceCents: 1_900,
          finalSale: true,
        },
      ],
    },
    {
      id: "ORD-1003",
      customerId: "cust-003",
      customerName: "Taylor Brooks (Synthetic)",
      customerEmail: "taylor.brooks@example.invalid",
      deliveredAtIso: "2025-12-17T16:30:00.000Z",
      status: "delivered",
      items: [
        {
          sku: "SKU-DOCK-03",
          name: "Thunderbolt Desk Dock",
          quantity: 1,
          unitPriceCents: 24_900,
          finalSale: false,
        },
      ],
    },
  ];

  const inventory: InventoryItem[] = [
    {
      sku: "SKU-HEADSET-01",
      name: "Studio Headset Pro",
      sellableQty: 14,
      quarantinedQty: 0,
      processedReturnIds: [],
    },
    {
      sku: "SKU-CABLE-FINAL",
      name: "Braided USB-C Cable (Clearance)",
      sellableQty: 32,
      quarantinedQty: 1,
      processedReturnIds: [],
    },
    {
      sku: "SKU-DOCK-03",
      name: "Thunderbolt Desk Dock",
      sellableQty: 6,
      quarantinedQty: 0,
      processedReturnIds: [],
    },
  ];

  const tickets: SupportTicket[] = [
    {
      id: "TKT-1001",
      orderId: "ORD-1001",
      customerId: "cust-001",
      customerEmail: "alex.mercer@example.invalid",
      subject: "Return request: unopened Studio Headset Pro",
      reportedCondition: "unopened",
      status: "open",
      messages: [
        {
          id: "MSG-1001",
          timestampIso: "2026-01-15T08:45:00.000Z",
          authorId: "cust-001",
          authorRole: "customer",
          body: "Ordered the wrong color. Box is still sealed; would like a return and refund.",
          internal: false,
        },
      ],
    },
    {
      id: "TKT-1002",
      orderId: "ORD-1002",
      customerId: "cust-002",
      customerEmail: "casey.lin@example.invalid",
      subject: "Return request: clearance USB-C cable from November",
      reportedCondition: "unopened",
      status: "open",
      messages: [
        {
          id: "MSG-1002",
          timestampIso: "2026-01-15T08:50:00.000Z",
          authorId: "cust-002",
          authorRole: "customer",
          body: "Found this cable in a drawer from November. Can I return it for a refund?",
          internal: false,
        },
      ],
    },
    {
      id: "TKT-1003",
      orderId: "ORD-1003",
      customerId: "cust-003",
      customerEmail: "taylor.brooks@example.invalid",
      subject: "Return request: Thunderbolt Desk Dock with light scuff",
      reportedCondition: "opened_cosmetic_damage",
      status: "open",
      messages: [
        {
          id: "MSG-1003",
          timestampIso: "2026-01-15T08:55:00.000Z",
          authorId: "cust-003",
          authorRole: "customer",
          body: "Opened the dock and noticed a minor cosmetic scuff on the casing. Delivered 29 days ago — can I still get a refund?",
          internal: false,
        },
      ],
    },
  ];

  return { actors, orders, inventory, tickets };
}
