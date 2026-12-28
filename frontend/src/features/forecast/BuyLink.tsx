import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export function BuyLink() {
  const navigate = useNavigate();
  return (
    <Button icon={ShoppingBag} onClick={() => void navigate('/plan/buy')}>
      Can I buy this?
    </Button>
  );
}
