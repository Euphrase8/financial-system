import { Settings } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import { MoneyShell } from '@/components/shell/MoneyShell';
import type { NavArea } from '@/components/shell/navigation';
import { productName } from './product';

/** Only areas that exist. Each module adds its own. */
const areas: NavArea[] = [{ label: 'Settings', icon: Settings, to: '/settings' }];

export function SignedIn() {
  return (
    <MoneyShell areas={areas} name={productName}>
      <Outlet />
    </MoneyShell>
  );
}
