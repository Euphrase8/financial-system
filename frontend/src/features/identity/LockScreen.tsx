import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/components/ui/toast';
import { WelcomeBack } from '@/features/auth/WelcomeBack';
import { forgetKept, isUnreachable } from '@/lib/device';
import { unlock } from '@/lib/lock';
import { checkOnDevice } from '@/lib/passkey';
import { checkPinOffline } from '@/lib/pin-offline';
import { knownPerson, quick, useKnown } from '@/lib/quick';
import { identityApi, type Me } from './api';
import { meQuery } from './queries';

const PASSWORD = '/auth/sign-in?with=password';

/** Stands in front of the app. It guards against someone holding the phone, not against someone who took it apart. */
export function LockScreen({ me }: { me: Me }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const known = useKnown();
  const [needsOffline, setNeedsOffline] = useState(!navigator.onLine);

  /** The server opened a session. It may belong to another person of this device. */
  const enter = async () => {
    const now = await identityApi.me();
    if (now.id !== me.id) {
      client.clear();
      await forgetKept();
    }
    client.setQueryData(meQuery.queryKey, now);
  };

  return (
    <WelcomeBack
      // Someone who locked the app before there were PINs has only the fingerprint or face.
      person={known?.id === me.id ? known : { pin: false, face: true, name: me.name.split(' ')[0] }}
      faceName={quick.faceName}
      openWithPin={async (pin) => {
        try {
          await quick.openWithPin(pin);
          await enter();
        } catch (cause) {
          if (isUnreachable(cause)) return checkPinOffline(pin);
          if (known?.pin && !knownPerson()?.pin) {
            toast.error(cause instanceof Error ? cause.message : 'Sign in with your password');
            await navigate(PASSWORD);
          }
          throw cause;
        }
      }}
      askAtOnce
      stopFace={quick.stopFace}
      openWithFace={async () => {
        if (needsOffline) return checkOnDevice();
        try {
          await quick.openWithFace();
          await enter();
        } catch (cause) {
          if (!isUnreachable(cause)) throw cause;
          // Safari may want a new press for the second question. The next one goes straight to the device.
          setNeedsOffline(true);
          await checkOnDevice();
        }
      }}
      onOpened={unlock}
      onForgotPin={async () => {
        await quick.forgotPin();
        await navigate(PASSWORD);
      }}
      onNotMe={async () => {
        // The lock opens only after the session has ended. Entries that wait stay for their owner.
        await identityApi.signOut();
        await quick.notMe();
        await navigate('/auth/sign-in', { replace: true });
        client.clear();
        await forgetKept();
        unlock();
      }}
      onPassword={() => void navigate(PASSWORD)}
    />
  );
}
