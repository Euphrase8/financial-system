import { useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { toast } from '@/components/ui/toast';
import type { AuthApi } from './api';
import { AuthShell, type AuthBrand, type AuthLayout } from './AuthShell';
import { VerifyEmailPage } from './VerifyEmailPage';
import { WelcomeBack } from './WelcomeBack';
import { ForgotPasswordPage, RegisterPage, ResetPasswordPage, SignInPage } from './pages';

interface AuthRoutesProps {
  api: AuthApi;
  brand: AuthBrand;
  layout: AuthLayout;
  onSignedIn: () => void;
  tools?: ReactNode;
  footer?: ReactNode;
}

/** Mount at a path ending in `/*`. Pages without an API method do not exist. */
export function AuthRoutes({ api, brand, layout, onSignedIn, tools, footer }: AuthRoutesProps) {
  const { pathname, search, key } = useLocation();
  const navigate = useNavigate();
  // Looked up once per visit of a page. Choosing a PIN must not swap the page that is still asking.
  const [visit, setVisit] = useState(() => ({ key, known: api.quick?.known() }));
  if (visit.key !== key) setVisit({ key, known: api.quick?.known() });
  const { quick } = api;
  const withPassword = () => void navigate({ search: '?with=password' });

  if (quick && visit.known && pathname.endsWith('/sign-in') && !search.includes('with=password')) {
    return (
      <WelcomeBack
        person={visit.known}
        faceName={quick.faceName}
        openWithPin={async (pin) => {
          await quick.openWithPin(pin).catch((cause: unknown) => {
            if (!quick.known()?.pin) {
              toast.error(cause instanceof Error ? cause.message : 'Sign in with your password');
              withPassword();
            }
            throw cause;
          });
        }}
        openWithFace={quick.openWithFace}
        stopFace={quick.stopFace}
        askAtOnce={quick.askAtOnce()}
        onOpened={onSignedIn}
        onForgotPin={async () => {
          await quick.forgotPin();
          withPassword();
        }}
        onNotMe={async () => {
          await quick.notMe();
          await navigate('.', { replace: true });
        }}
        onPassword={withPassword}
      />
    );
  }
  return (
    <AuthShell
      layout={layout}
      brand={brand}
      step={pathname}
      recovery={pathname.includes('password')}
      tools={tools}
      footer={footer}
    >
      <Routes>
        <Route path="sign-in" element={<SignInPage api={api} productName={brand.name} onSignedIn={onSignedIn} />} />
        {api.register && <Route path="register" element={<RegisterPage submit={api.register} quick={api.quick} onRegistered={onSignedIn} />} />}
        {api.requestReset && <Route path="forgot-password" element={<ForgotPasswordPage submit={api.requestReset} />} />}
        {api.resetPassword && <Route path="reset-password" element={<ResetPasswordPage submit={api.resetPassword} />} />}
        {api.verifyEmail && <Route path="verify-email" element={<VerifyEmailPage submit={api.verifyEmail} />} />}
        <Route path="*" element={<Navigate to="../sign-in" replace />} />
      </Routes>
    </AuthShell>
  );
}
