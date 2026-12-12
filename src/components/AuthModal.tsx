import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, Store, User, X } from 'lucide-react';
import { usePos } from '../context/PosContext';

export type AuthMode = 'signup' | 'signin' | 'forgot';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthMode;
  planHint?: string | null;
  onClose: () => void;
}

export function AuthModal({
  open,
  initialMode,
  planHint,
  onClose,
}: AuthModalProps) {
  const { authBusy, register, login, forgotPassword } = usePos();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryPin, setRecoveryPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [open, initialMode]);

  if (!open) return null;

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }
      if (!/^\d{4,6}$/.test(recoveryPin.trim())) {
        setErrorMsg('Recovery PIN must be 4 to 6 digits (used if you forget your password).');
        return;
      }
      const res = await register({
        name: name.trim(),
        restaurantName: restaurantName.trim() || `${name.trim()}'s Kitchen`,
        email: email.trim(),
        password,
        recoveryPin: recoveryPin.trim(),
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onClose();
      return;
    }

    if (mode === 'signin') {
      if (!email.trim() || !password) {
        setErrorMsg('Enter both your email and password.');
        return;
      }
      const res = await login({ email: email.trim(), password });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onClose();
      return;
    }

    if (mode === 'forgot') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg('Please enter your registered email address.');
        return;
      }
      if (!/^\d{4,6}$/.test(recoveryPin.trim())) {
        setErrorMsg('Enter the 4 to 6 digit Recovery PIN set during registration.');
        return;
      }
      if (newPassword.length < 8) {
        setErrorMsg('New password must be at least 8 characters long.');
        return;
      }
      const res = await forgotPassword({
        email: email.trim(),
        recoveryPin: recoveryPin.trim(),
        newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSuccessMsg(res.message);
      setPassword('');
      setNewPassword('');
      setRecoveryPin('');
      setMode('signin');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="auth-modal-heading"
              className="font-display text-lg font-bold text-slate-900"
            >
              {mode === 'signup'
                ? 'Create Restaurant Workspace'
                : mode === 'signin'
                  ? 'Sign In to Dastarkhwan POS'
                  : 'Reset Account Password'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {mode === 'signup'
                ? planHint
                  ? `Selected plan: ${planHint} · Includes preloaded starter menu`
                  : 'Launch an isolated POS, KDS & inventory workspace in seconds'
                : mode === 'signin'
                  ? 'Access your saved menu, orders, kitchen queue, and reports'
                  : 'Verify your email and Recovery PIN to set a new password'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close authentication modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        {mode !== 'forgot' && (
          <div className="border-b border-slate-100 bg-slate-50 px-6 py-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-xs">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
            >
              {successMsg}
            </div>
          )}

          {mode === 'signup' && (
            <>
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="mb-1 block font-medium text-slate-700"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Tariq Mehmood"
                    className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-restaurant-name"
                  className="mb-1 block font-medium text-slate-700"
                >
                  Restaurant / Brand Name
                </label>
                <div className="relative">
                  <Store
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-restaurant-name"
                    type="text"
                    required
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="e.g. Mehran Darbar Grill & Karahi"
                    className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block font-medium text-slate-700"
            >
              Work Email Address
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@restaurant.pk"
                className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="font-medium text-slate-700"
                >
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signup'
                      ? 'Minimum 8 characters'
                      : 'Enter your password'
                  }
                  className="w-full rounded-lg border border-slate-200 py-2 pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {(mode === 'signup' || mode === 'forgot') && (
            <div>
              <label
                htmlFor="auth-recovery-pin"
                className="mb-1 block font-medium text-slate-700"
              >
                {mode === 'signup'
                  ? 'Security Recovery PIN (4–6 digits)'
                  : 'Your Security Recovery PIN'}
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-recovery-pin"
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={recoveryPin}
                  onChange={(e) =>
                    setRecoveryPin(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="e.g. 4829"
                  className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 font-mono text-sm tracking-widest text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
              </div>
              {mode === 'signup' && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Used to verify your identity if you ever need to reset your
                  password.
                </p>
              )}
            </div>
          )}

          {mode === 'forgot' && (
            <div>
              <label
                htmlFor="auth-new-password"
                className="mb-1 block font-medium text-slate-700"
              >
                New Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-new-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-lg border border-slate-200 py-2 pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
          >
            {authBusy
              ? 'Please wait...'
              : mode === 'signup'
                ? 'Create Account & Launch POS'
                : mode === 'signin'
                  ? 'Sign In to Workspace'
                  : 'Reset Password'}
          </button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full py-1 text-center text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
