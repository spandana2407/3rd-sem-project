import { useEffect, useState, type FormEvent } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { CheckCircle2, Database, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { auth, firebaseConfig } from '../lib/firebase';
import {
  CURRENCY_META,
  FIELD_LIMITS,
  type CurrencyCode,
  type ThemeMode,
  type UserProfile,
} from '../types/finance';

interface ProfileViewProps {
  userProfile: UserProfile;
  theme: ThemeMode;
  seeding: boolean;
  onToggleTheme: () => void;
  onUpdateProfile: (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlySavingsTarget: number;
    theme: ThemeMode;
  }) => Promise<void>;
  onSeedDemo: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function ProfileView({
  userProfile,
  theme,
  seeding,
  onToggleTheme,
  onUpdateProfile,
  onSeedDemo,
  onNotify,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(userProfile.currency);
  const [savingsTarget, setSavingsTarget] = useState(String(userProfile.monthlySavingsTarget));
  const [saving, setSaving] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  useEffect(() => {
    setDisplayName(userProfile.displayName);
    setCurrency(userProfile.currency);
    setSavingsTarget(String(userProfile.monthlySavingsTarget));
  }, [userProfile]);

  const currentUser = auth.currentUser;
  const emailVerified = Boolean(currentUser?.emailVerified);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = displayName.trim();
    if (!clean) {
      onNotify('error', 'Name required', 'Please enter a valid display name.');
      return;
    }
    const target = Number(savingsTarget);
    if (!Number.isFinite(target) || target < 0) {
      onNotify('error', 'Invalid target', 'Monthly savings target must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: clean,
        currency,
        monthlySavingsTarget: target,
        theme,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setSendingVerify(true);
    try {
      await sendEmailVerification(currentUser);
      onNotify('success', 'Verification email sent', 'Check your inbox to verify your email address.');
    } catch (err) {
      onNotify(
        'error',
        'Could not send email',
        err instanceof Error ? err.message : 'Please try again later.'
      );
    } finally {
      setSendingVerify(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage your display preferences, currency, theme, and account security.
        </p>
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Account Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Changes save directly to your private Firestore profile.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Email Address (read-only)
            </label>
            <input
              id="prof-email"
              type="email"
              readOnly
              value={userProfile.email}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 text-sm text-slate-600 dark:text-slate-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="prof-currency"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Preferred Currency
            </label>
            <select
              id="prof-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prof-target"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly Savings Target ({CURRENCY_META[currency]?.symbol || '$'})
            </label>
            <input
              id="prof-target"
              type="number"
              step="10"
              min="0"
              value={savingsTarget}
              onChange={(e) => setSavingsTarget(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Security & Verification */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Account Security &amp; Data Isolation
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Firestore security rules restrict all transactions, budgets, and savings goals under
              your personal UID path. No other signed-in user can read or edit your records.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {emailVerified ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  Email verified
                </span>
              </>
            ) : (
              <>
                <Mail className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  Email verification pending
                </span>
              </>
            )}
          </div>

          {!emailVerified && (
            <button
              type="button"
              disabled={sendingVerify}
              onClick={handleResendVerification}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {sendingVerify ? 'Sending...' : 'Send Verification Email'}
            </button>
          )}
        </div>
      </section>

      {/* Sample Demo Data & Firebase Setup Guide */}
      <div className="grid md:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Database className="w-4 h-4 text-navy-800 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Sample Demo Dataset
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Load 6 realistic transactions, 2 monthly budgets, and 2 savings goals once to
              demonstrate FinPulse charts, alerts, and reports.
            </p>
          </div>
          <button
            type="button"
            disabled={userProfile.demoSeeded || seeding}
            onClick={onSeedDemo}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {userProfile.demoSeeded
              ? 'Sample Data Already Loaded'
              : seeding
                ? 'Loading Sample Data...'
                : 'Load Sample Demo Data'}
          </button>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Firebase Setup Checklist
          </h2>
          <ol className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              Connected project: <strong className="font-mono text-slate-800 dark:text-slate-200">{firebaseConfig.projectId}</strong>
            </li>
            <li>Google Sign-In is enabled via Firebase Authentication.</li>
            <li>
              For Email/Password login, ensure <strong>Email/Password</strong> is enabled under
              Firebase Console → Authentication → Sign-in method.
            </li>
            <li>Hardened Firestore security rules are deployed for owner-only access.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
