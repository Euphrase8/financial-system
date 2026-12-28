import { createContext, useContext, type ReactNode } from 'react';

const PermissionContext = createContext<ReadonlySet<string>>(new Set());

export const PermissionProvider = PermissionContext.Provider;

export function useCan(permission: string): boolean {
  return useContext(PermissionContext).has(permission);
}

interface PermissionGateProps {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
}

/** Usability only. The API must enforce the same permission on its own. */
export function PermissionGate({ permission, children, fallback = null }: PermissionGateProps) {
  return useCan(permission) ? children : fallback;
}
