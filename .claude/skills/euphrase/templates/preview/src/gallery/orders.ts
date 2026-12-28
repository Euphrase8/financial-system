export interface Order {
  id: string;
  number: number;
  customer: string;
  status: 'paid' | 'pending' | 'overdue' | 'draft';
  amount: number;
  created_at: string;
}

const customers = ['Asha Mushi', 'Juma Bakari', 'Neema John', 'Baraka Said', 'Rehema Ally', 'Daudi Peter', 'Zawadi Omari', 'Salma Hassan'];
const statuses: Order['status'][] = ['paid', 'pending', 'paid', 'overdue', 'draft', 'pending', 'paid'];

/** Invented records for the preview. */
export const sampleOrders: Order[] = Array.from({ length: 34 }, (_, index) => ({
  id: String(index + 1),
  number: 1001 + index,
  customer: customers[(index * 5) % customers.length] ?? 'Asha Mushi',
  status: statuses[index % statuses.length] ?? 'draft',
  amount: 12_000 + ((index * 73_500) % 940_000),
  created_at: new Date(Date.UTC(2026, 10, 1 + index, 9)).toISOString(),
}));
