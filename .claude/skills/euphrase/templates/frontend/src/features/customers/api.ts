import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type Page } from '@/lib/api';

export interface Customer {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'inactive';
  created_at: string;
}

export interface CustomerQuery {
  page: number;
  limit: number;
  sort: string;
  q: string;
}

export function useCustomers(query: CustomerQuery) {
  return useQuery({
    queryKey: ['customers', query],
    queryFn: ({ signal }) => api<Page<Customer>>('/customers', { query: { ...query }, signal }),
    placeholderData: keepPreviousData,
  });
}
