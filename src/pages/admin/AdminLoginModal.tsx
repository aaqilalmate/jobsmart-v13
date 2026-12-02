import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Clock,
  Check,
} from 'lucide-react';
import { AdminUser } from '../../types';
import { apiClient } from '../../lib/api';
import { checkLoginLockout, LockoutStatus } from '../../lib/security';

interface AdminLoginModalProps {
  onSuccess: (user: AdminUser) => void;
  onCancel: () => void;
}

const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCaptchaChallenge(length = 5): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)];
  }
  return code;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({ onSuccess, onCancel }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Interactive Anti-Robot CAPTCHA state
  const [robotChecked, setRobotChecked] = useState(false);
  const [captchaTarget, setCaptchaTarget] = useState<string>(() => generateCaptchaChallenge(5));
  const [captchaInput, setCaptchaInput] = useState('');

  // Progressive 3-Wrong-Entries Lockout Timer state
  const [lockoutState, setLockoutState] = useState<LockoutStatus>(() =>
    checkLoginLockout('admin', 'global', 3)
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCaptcha = useCallback(() => {
    setCaptchaTarget(generateCaptchaChallenge(5));
    setCaptchaInput('');
  }, []);

  // Poll lockout countdown every second so the live time-loading bar and MM:SS clock update smoothly
  useEffect(() => {
    const syncLockout = () => {
      const identifier = username.trim() || 'global';
      const status = checkLoginLockout('admin', identifier, 3);
      setLockoutState(status);
    };
    syncLockout();
    const timer = window.setInterval(syncLockout, 1000);
    return () => window.clearInterval(timer);
  }, [username]);

  const isCaptchaVerified =
    robotChecked &&
    captchaInput.trim().toUpperCase() === captchaTarget.toUpperCase();

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const currentLock = checkLoginLockout('admin', username || 'global', 3);
    if (currentLock.locked) {
      setLockoutState(currentLock);
      return;
    }

    if (!robotChecked) {
      setError('Please check the Anti-Robot confirmation box and enter the security code.');
      return;
    }

    if (!isCaptchaVerified) {
      setError('Anti-Robot security code does not match. Please enter the 5 characters shown.');
      refreshCaptcha();
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.adminLogin(username, password);
      if (res.lockout) {
        setLockoutState(res.lockout);
      }

      if (!res.success) {
        refreshCaptcha();
        throw new Error(res.error || 'Invalid email or password.');
      }

      if (res.user) {
        onSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setResetMessage(null);
    const res = await apiClient.sendPasswordReset(username);
    if (res.success) {
      setResetMessage('If this email has an account, a password reset link has been sent.');
    } else {
      setError(res.error || 'Could not send the reset email.');
    }
  };

  const progressPercent =
    lockoutState.locked && lockoutState.totalLockoutSec > 0
      ? Math.min(
          100,
          Math.max(
            4,
            Math.round(
              ((lockoutState.totalLockoutSec - lockoutState.remainingSec) /
                lockoutState.totalLockoutSec) *
                100
            )
          )
        )
      : 0;

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 sm:p-10 shadow-2xl border border-slate-800 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Jobsmart Admin Portal
          </h1>
          <p className="text-xs text-slate-500">
            Authorized Super Admin & Administrator Sign-In
          </p>
        </div>

        {/* ================================================================= */}
        {/* PROGRESSIVE 3-WRONG-ENTRIES TIME-LOADING COOLDOWN SCREEN          */}
        {/* ================================================================= */}
        {lockoutState.locked ? (
          <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-4 border border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-red-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>3 Wrong Entries — Access Restricted</span>
              </span>
              <span className="font-mono text-slate-400">
                Tier {lockoutState.lockoutTier} ({lockoutState.multiplier}x)
              </span>
            </div>

            <div className="text-center py-2 space-y-1">
              <div className="text-3xl font-extrabold font-mono tabular-nums tracking-wider text-white">
                {formatCountdown(lockoutState.remainingSec)}
              </div>
              <p className="text-[11px] text-slate-400">
                Cooldown loading active ({Math.round(lockoutState.totalLockoutSec / 60)} min lock · multiplies on repeated wrong entries)
              </p>
            </div>

            {/* Live Loading Progress Bar */}
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="text-[11px] text-slate-400 text-center font-mono">
              Unlocking form automatically when timer reaches 00:00
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 text-xs text-red-700 flex items-start gap-2 border border-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

              <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Enter your administrator email"
                      className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-mono"
                    />
                  </div>
                </div>

                {/* ========================================================= */}
                {/* ANTI-ROBOT CONFIRMATION & VISUAL SECURITY CODE FILTER     */}
                {/* ========================================================= */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setRobotChecked(!robotChecked)}
                      className="flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div
                        className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                          robotChecked
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {robotChecked && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <span className="text-xs font-bold text-slate-800">
                        I am not a robot (Anti-Bot Filter)
                      </span>
                    </button>
                    <span className="text-[10px] font-mono text-slate-400">
                      {isCaptchaVerified ? 'Verified' : 'Required'}
                    </span>
                  </div>

                  {robotChecked && (
                    <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        {/* Stylized SVG Distorted Security Code Challenge */}
                        <div className="flex-1 bg-slate-900 rounded-lg px-3 py-2 flex items-center justify-center select-none overflow-hidden relative">
                          <svg
                            viewBox="0 0 160 36"
                            className="w-full h-8"
                            aria-label="Security verification challenge"
                          >
                            <line
                              x1="8"
                              y1="8"
                              x2="152"
                              y2="28"
                              stroke="#3b82f6"
                              strokeWidth="1.5"
                              strokeOpacity="0.45"
                            />
                            <line
                              x1="12"
                              y1="29"
                              x2="148"
                              y2="9"
                              stroke="#94a3b8"
                              strokeWidth="1.2"
                              strokeOpacity="0.4"
                            />
                            {captchaTarget.split('').map((char, idx) => {
                              const x = 22 + idx * 27;
                              const y = 24 + (idx % 2 === 0 ? -2 : 2);
                              const rotate = idx % 2 === 0 ? -8 : 9;
                              return (
                                <text
                                  key={idx}
                                  x={x}
                                  y={y}
                                  fill="#f8fafc"
                                  fontSize="19"
                                  fontWeight="bold"
                                  fontFamily="monospace"
                                  transform={`rotate(${rotate}, ${x}, ${y})`}
                                >
                                  {char}
                                </text>
                              );
                            })}
                          </svg>
                        </div>

                        <button
                          type="button"
                          onClick={refreshCaptcha}
                          title="Refresh security code"
                          className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        type="text"
                        required
                        maxLength={5}
                        value={captchaInput}
                        onChange={(e) => setCaptchaInput(e.target.value.toUpperCase())}
                        placeholder="Type the 5-character code above"
                        className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono uppercase tracking-widest text-center font-bold"
                      />
                    </div>
                  )}
                </div>

                {lockoutState.attempts > 0 && (
                  <div className="text-[11px] font-mono text-amber-700 text-center">
                    Failed attempts: {lockoutState.attempts}/3 (Locks for{' '}
                    {Math.round(lockoutState.totalLockoutSec / 60)} min on 3rd wrong entry)
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs py-3 rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    <span>
                      {loading ? 'Authenticating...' : 'Sign In to Admin Dashboard'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
              {resetMessage && <p className="text-xs text-emerald-700 text-center">{resetMessage}</p>}
              <button
                type="button"
                onClick={handlePasswordReset}
                className="w-full text-xs text-slate-500 hover:text-slate-800 font-semibold py-1.5 cursor-pointer"
              >
                Forgot your password?
              </button>
          </>
        )}

        <div className="text-center pt-1">
          <button
            onClick={onCancel}
            className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
          >
            ← Return to Public Website
          </button>
        </div>
      </div>
    </div>
  );
};
