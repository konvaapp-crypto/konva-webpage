import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
} from 'lucide-react';
import { KonvaLogo } from '../components/KonvaLogo.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { useRuntimeConfig } from '../hooks/useRuntimeConfig.ts';
import { apiRequest } from '../services/api.ts';
import type { Permission, SafeAdminProfile } from '../types/index.ts';

export function LoginPage() {
  usePageMeta(
    'Administrator Login — KONVA Admin Portal',
    'Protected administrative sign-in for authorized KONVA personnel at Prestech Innovation.'
  );
  const {
    isAuthenticated,
    bootstrapStatus,
    loadingBootstrap,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    refreshBootstrapStatus,
    completeAuthenticatedSession,
  } = useAuth();
  const { portalMode, publicWebsiteUrl } = useRuntimeConfig();
  const navigate = useNavigate();

  // Bootstrap setup state
  const [setupName, setSetupName] = useState('Prestech Super Admin');
  const [setupEmail, setSetupEmail] = useState('konva.app@gmail.com');
  const [setupPassword, setSetupPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [setupTotpInfo, setSetupTotpInfo] = useState<{
    secret: string;
    otpAuthUri: string;
    previewCode?: string;
  } | null>(null);

  // Login step state
  const [administratorName, setAdministratorName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(false);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [authenticatedAdminName, setAuthenticatedAdminName] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpHint, setTotpHint] = useState<{
    secret?: string;
    previewCode?: string;
    otpAuthUri: string;
  } | null>(null);

  // Forgot password view state
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleClaimBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredNotice();
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        message: string;
        admin: SafeAdminProfile;
        totpSetup: { secret: string; otpAuthUri: string; previewCode?: string };
      }>('/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ name: setupName, email: setupEmail, password: setupPassword }),
      });
      setSetupTotpInfo(res.totpSetup);
      setAdministratorName(res.admin.name);
      setPassword(setupPassword);
      setNotice(res.message);
      await refreshBootstrapStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim Super Admin credential.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredNotice();
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        twoFactorRequired: boolean;
        challengeToken: string;
        adminName: string;
        email: string;
        totpEnrollmentHint: { otpAuthUri: string; secret?: string; previewCode?: string };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ administratorName, password }),
      });
      setChallengeToken(res.challengeToken);
      setAuthenticatedAdminName(res.adminName || administratorName);
      setTotpHint(res.totpEnrollmentHint);
      if (res.totpEnrollmentHint.previewCode) {
        setTotpCode(res.totpEnrollmentHint.previewCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeToken) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        token: string;
        sessionId: string;
        expiresAt: string;
        admin: SafeAdminProfile;
        permissions: Permission[];
      }>('/auth/verify-2fa', {
        method: 'POST',
        body: JSON.stringify({ challengeToken, code: totpCode, rememberSession }),
      });
      completeAuthenticatedSession(res);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Two-factor verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setNotice(res.message);
      setForgotMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit recovery request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0D20] text-white flex flex-col justify-between p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle brand ambient glow */}
      <div
        className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 w-[560px] h-[420px] rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #762EFF 0%, transparent 70%)' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-48 right-1/4 w-[460px] h-[420px] rounded-full opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #E52DEB 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      {/* Top Navigation & Centered KONVA Brand Logo */}
      <header className="w-full max-w-5xl mx-auto relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 pt-1">
        <div className="justify-self-start">
          {portalMode === 'admin' ? (
            publicWebsiteUrl ? (
              <a
                href={publicWebsiteUrl}
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-lg px-2 py-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">KONVA Website</span>
              </a>
            ) : null
          ) : (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20DDFB] rounded-lg px-2 py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Website</span>
            </Link>
          )}
        </div>

        <div className="justify-self-center flex justify-center">
          <KonvaLogo height={44} />
        </div>

        <div className="justify-self-end" aria-hidden="true" />
      </header>

      {/* Centered Clean Sign-In Box */}
      <main className="w-full max-w-md mx-auto my-8 relative z-10">
        <div className="konva-glass rounded-2xl p-7 sm:p-9">
          {sessionExpiredNotice && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{sessionExpiredNotice}</span>
            </div>
          )}

          {loadingBootstrap ? (
            <div className="space-y-4">
              <div className="h-6 w-48 bg-white/10 rounded animate-pulse" />
              <div className="h-11 w-full bg-white/10 rounded-lg animate-pulse" />
              <div className="h-11 w-full bg-white/10 rounded-lg animate-pulse" />
              <div className="h-11 w-full bg-white/10 rounded-lg animate-pulse" />
            </div>
          ) : bootstrapStatus?.needsBootstrap ? (
            <form onSubmit={handleClaimBootstrap} className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold text-white">
                  Claim Super Admin Access
                </h1>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Create the primary Super Admin password to lock initial provisioning and generate
                  your 2FA TOTP authenticator secret.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Name of Administrator
                  </label>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#20DDFB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#20DDFB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Password (min 10 chars, upper, lower, number)
                  </label>
                  <div className="relative">
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      required
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Create strong Super Admin password"
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#20DDFB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPassword((v) => !v)}
                      aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-white"
                    >
                      {showSetupPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white konva-primary-btn disabled:opacity-50"
              >
                {submitting ? 'Provisioning Credential...' : 'Claim Super Admin & Continue'}
              </button>
            </form>
          ) : forgotMode ? (
            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold text-white">Forgot Password</h1>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Enter your administrator email address to queue a verified password reset request
                  with your Super Admin.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="admin@prestech.io"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#20DDFB]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError(null);
                  }}
                  className="px-4 py-2.5 rounded-lg text-xs font-medium bg-[#0D0D20] text-slate-300 hover:text-white border border-white/10"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold text-white konva-primary-btn disabled:opacity-50"
                >
                  {submitting ? 'Submitting Request...' : 'Request Reset Verification'}
                </button>
              </div>
            </form>
          ) : !challengeToken ? (
            <form onSubmit={handlePasswordStep} className="space-y-5">
              <div className="text-center">
                <h1 className="font-display text-2xl font-semibold text-white">
                  Administrator Sign In
                </h1>
              </div>

              {notice && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              {setupTotpInfo && (
                <div className="p-3.5 rounded-lg bg-[#0D0D20]/80 border border-[#20DDFB]/30 text-xs space-y-1">
                  <div className="font-semibold text-white">2FA Authenticator Secret Provisioned</div>
                  <div className="text-slate-300">
                    Add secret{' '}
                    <code className="text-[#20DDFB] font-mono">{setupTotpInfo.secret}</code> to your
                    authenticator app before verifying Step 2.
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-name-input"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Name of Administrator
                  </label>
                  <input
                    id="admin-name-input"
                    type="text"
                    required
                    autoComplete="username"
                    value={administratorName}
                    onChange={(e) => setAdministratorName(e.target.value)}
                    placeholder="Enter name of administrator"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#20DDFB]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="admin-password-input"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(
                          administratorName.includes('@') ? administratorName : ''
                        );
                        setForgotMode(true);
                        setError(null);
                      }}
                      className="text-xs text-[#20DDFB] hover:text-white transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#20DDFB]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession(e.target.checked)}
                    className="accent-[#762EFF] rounded"
                  />
                  <span>Remember session on this browser</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white konva-primary-btn disabled:opacity-50"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTwoFactorStep} className="space-y-5">
              <div>
                <div className="text-xs font-medium text-[#E52DEB]">
                  Two-Factor Verification
                </div>
                <h1 className="font-display text-2xl font-semibold text-white mt-1">
                  Verify 6-Digit Code
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Enter the 6-digit verification code for{' '}
                  <strong className="text-white">
                    {authenticatedAdminName || administratorName}
                  </strong>
                  .
                </p>
              </div>

              {totpHint?.previewCode && (
                <div className="p-3.5 rounded-lg bg-[#0D0D20]/80 border border-[#20DDFB]/30 text-xs space-y-1">
                  <div className="font-semibold text-[#20DDFB]">
                    Development Preview 2FA Challenge
                  </div>
                  <div className="text-slate-300">
                    Current TOTP code:{' '}
                    <code className="text-white font-mono font-semibold">
                      {totpHint.previewCode}
                    </code>
                    {totpHint.secret && (
                      <>
                        {' · '}Secret:{' '}
                        <code className="text-slate-300 font-mono">{totpHint.secret}</code>
                      </>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D20]/90 border border-white/15 text-lg font-mono tracking-widest text-white text-center focus:outline-none focus:border-[#20DDFB]"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setChallengeToken(null);
                    setTotpCode('');
                    setError(null);
                  }}
                  className="px-4 py-2.5 rounded-lg text-xs font-medium bg-[#0D0D20] text-slate-300 hover:text-white border border-white/10"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting || totpCode.length !== 6}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold text-white konva-primary-btn disabled:opacity-50"
                >
                  {submitting ? 'Verifying Code...' : 'Verify & Enter Portal'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-[11px] text-slate-500 relative z-10">
        KONVA Admin Portal · Prestech Innovation
      </footer>
    </div>
  );
}
