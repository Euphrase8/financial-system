import { useQuery } from '@tanstack/react-query';
import { captureApi } from './api';

/** Below the ledger, because every entry can change what a message seems to be. */
export const useMessages = () => useQuery({ queryKey: ['ledger', 'messages'], queryFn: ({ signal }) => captureApi.messages(signal) });
