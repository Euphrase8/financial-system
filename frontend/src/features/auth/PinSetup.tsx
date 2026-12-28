import { useState } from 'react';
import { PinScreen } from '@/components/shared/PinScreen';
import { Button } from '@/components/ui/Button';
import { pinProblem } from '@/lib/quick';

interface PinSetupProps {
  /** Runs when the same PIN was typed twice. */
  onPin: (pin: string) => Promise<void>;
  skipText: string;
  onSkip: () => void;
}

/** Choose a PIN, then repeat it. */
export function PinSetup({ onPin, skipText, onSkip }: PinSetupProps) {
  const [first, setFirst] = useState<string>();
  const [message, setMessage] = useState<string>();
  const type = async (pin: string) => {
    if (first === undefined) {
      const problem = pinProblem(pin);
      setMessage(problem);
      if (!problem) setFirst(pin);
      return;
    }
    if (pin === first) return onPin(pin);
    setFirst(undefined);
    setMessage('The two PINs were different. Start again.');
  };
  return (
    <PinScreen
      over
      title={first === undefined ? 'Create a PIN' : 'Repeat your PIN'}
      message={message}
      onPin={type}
      extra={
        <Button variant="ghost" className="mt-1" onClick={onSkip}>
          {skipText}
        </Button>
      }
    >
      <p className="text-muted">{first === undefined ? 'It opens this app on this device. Do not use the PIN of your bank or mobile money.' : 'Type the same 4 digits again.'}</p>
    </PinScreen>
  );
}
