import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HeaderAction } from '@/components/ui/HeaderAction';

export function BuyLink() {
  const navigate = useNavigate();
  return (
    <HeaderAction icon={ShoppingBag} onClick={() => void navigate('/plan/buy')}>
      Can I buy this?
    </HeaderAction>
  );
}
