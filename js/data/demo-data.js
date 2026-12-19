// Relative dates keep the demo useful whenever the project is opened.
const dayAt = (offset, hour = 9, minute = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

export const demoData = {
  schemaVersion: 11,
  suppliers: [
    { id: "supplier-demo-001", name: "Delta Industrial Supplies", contact: "Procurement Desk", email: "orders@delta-industrial.example", phone: "+234 809 555 0101", address: "Port Harcourt, Rivers State", createdAt: dayAt(-18) },
    { id: "supplier-demo-002", name: "Prime Electrical Traders", contact: "Sales Team", email: "sales@prime-electrical.example", phone: "+234 809 555 0102", address: "Port Harcourt, Rivers State", createdAt: dayAt(-12) }
  ],
  purchaseOrders: [],
  followUps: [],
  customerFeedback: [],
  invoices: [],
  payments: [],
  inventoryItems: [
    { id: "part-filter-001", sku: "HVAC-FLT-001", name: "AC air filter", category: "HVAC", unit: "pcs", onHand: 18, reorderLevel: 6, unitCost: 8500, createdAt: dayAt(-12), updatedAt: dayAt(-1) },
    { id: "part-copper-001", sku: "PLB-COP-015", name: "Copper pipe 15mm", category: "Plumbing", unit: "lengths", onHand: 4, reorderLevel: 8, unitCost: 12500, createdAt: dayAt(-10), updatedAt: dayAt(-2) },
    { id: "part-breaker-001", sku: "ELC-BRK-020", name: "20A circuit breaker", category: "Electrical", unit: "pcs", onHand: 12, reorderLevel: 5, unitCost: 6400, createdAt: dayAt(-8), updatedAt: dayAt(-1) }
  ],
  inventoryMovements: [
    { id: "movement-demo-001", itemId: "part-filter-001", type: "receipt", quantity: 18, balanceAfter: 18, reason: "Opening stock", jobId: "", createdAt: dayAt(-12) },
    { id: "movement-demo-002", itemId: "part-copper-001", type: "receipt", quantity: 10, balanceAfter: 10, reason: "Opening stock", jobId: "", createdAt: dayAt(-10) },
    { id: "movement-demo-003", itemId: "part-copper-001", type: "issue", quantity: 6, balanceAfter: 4, reason: "Pipe repair materials", jobId: "FF-1027", createdAt: dayAt(-2) },
    { id: "movement-demo-004", itemId: "part-breaker-001", type: "receipt", quantity: 12, balanceAfter: 12, reason: "Opening stock", jobId: "", createdAt: dayAt(-8) }
  ],
  jobs: [
    { id: "FF-1028", title: "Air conditioner repair", category: "HVAC", customerId: "customer-1", status: "in-progress", priority: "high", technicianId: "tech-1", createdAt: dayAt(-2), scheduledAt: dayAt(0, 9) },
    { id: "FF-1027", title: "Kitchen pipe repair", category: "Plumbing", customerId: "customer-2", status: "scheduled", priority: "normal", technicianId: "tech-2", createdAt: dayAt(-1), scheduledAt: dayAt(0, 10, 30) },
    { id: "FF-1026", title: "Office wiring check", category: "Electrical", customerId: "customer-3", status: "scheduled", priority: "urgent", technicianId: "tech-3", createdAt: dayAt(-1), scheduledAt: dayAt(0, 13) },
    { id: "FF-1025", title: "Generator servicing", category: "Maintenance", customerId: "customer-4", status: "new", priority: "normal", technicianId: null, createdAt: dayAt(0), scheduledAt: dayAt(0, 15) },
    { id: "FF-1024", title: "Water heater inspection", category: "Plumbing", customerId: "customer-5", status: "completed", priority: "low", technicianId: "tech-4", createdAt: dayAt(-3), scheduledAt: dayAt(-1, 11), completedAt: dayAt(-1, 12) },
    { id: "FF-1023", title: "Cold room inspection", category: "HVAC", customerId: "customer-1", status: "in-progress", priority: "high", technicianId: "tech-1", createdAt: dayAt(-2), scheduledAt: dayAt(1, 9) },
    { id: "FF-1022", title: "Office generator check", category: "Maintenance", customerId: "customer-3", status: "completed", priority: "normal", technicianId: "tech-3", createdAt: dayAt(-5), scheduledAt: dayAt(-3, 14), completedAt: dayAt(-3, 15) },
    { id: "FF-1021", title: "Bathroom leak repair", category: "Plumbing", customerId: "customer-2", status: "scheduled", priority: "normal", technicianId: "tech-2", createdAt: dayAt(-4), scheduledAt: dayAt(2, 11) }
  ],
  technicians: [
    { id: "tech-1", name: "Michael Johnson", specialty: "HVAC", email: "michael@example.com", phone: "+234 801 111 1001" },
    { id: "tech-2", name: "Samuel Adams", specialty: "Plumbing", email: "samuel@example.com", phone: "+234 802 222 2002" },
    { id: "tech-3", name: "Chidi Emmanuel", specialty: "Electrical", email: "chidi@example.com", phone: "+234 803 333 3003" },
    { id: "tech-4", name: "Tunde Okafor", specialty: "Maintenance", email: "tunde@example.com", phone: "+234 804 444 4004" }
  ],
  customers: [
    { id: "customer-1", name: "David Okoro", email: "customer1@example.com", phone: "+234 805 000 0001", createdAt: dayAt(-1), address: { street: "", city: "", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], interactions: [], accountStatus: "active" },
    { id: "customer-2", name: "Grace Williams", email: "customer2@example.com", phone: "+234 805 000 0002", createdAt: dayAt(-2), address: { street: "", city: "", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], interactions: [], accountStatus: "active" },
    { id: "customer-3", name: "Peter Nwosu", email: "customer3@example.com", phone: "+234 805 000 0003", createdAt: dayAt(-3), address: { street: "", city: "", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], interactions: [], accountStatus: "active" },
    { id: "customer-4", name: "Bright Stores", email: "customer4@example.com", phone: "+234 805 000 0004", createdAt: dayAt(-4), address: { street: "", city: "", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], interactions: [], accountStatus: "active" },
    { id: "customer-5", name: "Amaka Eze", email: "customer5@example.com", phone: "+234 805 000 0005", createdAt: dayAt(-5), address: { street: "", city: "", state: "Rivers", postalCode: "", country: "Nigeria" }, serviceLocations: [], notes: [], interactions: [], accountStatus: "active" }
  ]
};
