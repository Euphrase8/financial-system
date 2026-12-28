import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { AuthApi } from './api';
import { AuthShell, type AuthBrand, type AuthLayout } from './AuthShell';
import { VerifyEmailPage } from './VerifyEmailPage';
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
  const { pathname } = useLocation();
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
        {api.register && <Route path="register" element={<RegisterPage submit={api.register} quick={api.quickSignIn} onRegistered={onSignedIn} />} />}
        {api.requestReset && <Route path="forgot-password" element={<ForgotPasswordPage submit={api.requestReset} />} />}
        {api.resetPassword && <Route path="reset-password" element={<ResetPasswordPage submit={api.resetPassword} />} />}
        {api.verifyEmail && <Route path="verify-email" element={<VerifyEmailPage submit={api.verifyEmail} />} />}
        <Route path="*" element={<Navigate to="../sign-in" replace />} />
      </Routes>
    </AuthShell>
  );
}
