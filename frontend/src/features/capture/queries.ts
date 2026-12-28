import { useQuery } from '@tanstack/react-query';
import { captureApi, type FileOwner } from './api';

/** Below the ledger, because every entry can change what a message seems to be. */
export const useMessages = () => useQuery({ queryKey: ['ledger', 'messages'], queryFn: ({ signal }) => captureApi.messages(signal) });

export const filesKey = (owner: FileOwner) => ['files', owner] as const;
export const useFiles = (owner: FileOwner) => useQuery({ queryKey: filesKey(owner), queryFn: ({ signal }) => captureApi.files(owner, signal) });
