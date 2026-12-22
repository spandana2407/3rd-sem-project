import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertTriangle } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { BudgetPlannerView } from './components/BudgetPlannerView';
import { CalculatorsView } from './components/CalculatorsView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImportCsvModal } from './components/ImportCsvModal';
import { LiteracyView } from './components/LiteracyView';
import { Modal } from './components/Modal';
import { ProfileView } from './components/ProfileView';
import { ReportsView } from './components/ReportsView';
import { SavingsGoalsView } from './components/SavingsGoalsView';
import { ToastContainer } from './components/ToastContainer';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { auth } from './lib/firebase';
import {
  addSavingsGoal,
  addTransaction,
  contributeToGoal,
  deleteBudget,
  deleteSavingsGoal,
  deleteTransaction,
  ensureUserProfile,
  fetchUserBudgets,
  fetchUserGoals,
  fetchUserTransactions,
  importTransactionsBatch,
  seedDemoDataOnce,
  updateSavingsGoal,
  updateTransaction,
  updateUserProfilePrefs,
  upsertBudget,
  type BudgetInput,
  type GoalInput,
  type TransactionInput,
} from './lib/firestoreService';
import { formatCurrency, getCurrentYearMonth, isQuotaError } from './lib/formatters';
import type {
  AppNotification,
  BudgetRecord,
  CurrencyCode,
  NavSection,
  SavingsGoalRecord,
  ThemeMode,
  ToastMessage,
  TransactionRecord,
  TransactionType,
  UserProfile,
} from './types/finance';

interface DeleteTarget {
  kind: 'transaction' | 'budget' | 'goal';
  id: string;
  label: string;
}

function FinPulseApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('finpulse_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [txModalLockType, setTxModalLockType] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, message?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('finpulse_theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (firebaseUser && userProfile) {
      void updateUserProfilePrefs(firebaseUser.uid, {
        displayName: userProfile.displayName,
        currency: userProfile.currency,
        monthlySavingsTarget: userProfile.monthlySavingsTarget,
        theme: next,
      })
        .then(() => {
          setUserProfile((prev) => (prev ? { ...prev, theme: next } : prev));
        })
        .catch(() => {
          // Theme already applied locally
        });
    }
  };

  const handleChangeCurrency = (nextCurrency: CurrencyCode) => {
    if (!firebaseUser || !userProfile || nextCurrency === userProfile.currency) return;
    setUserProfile((prev) => (prev ? { ...prev, currency: nextCurrency } : prev));
    void updateUserProfilePrefs(firebaseUser.uid, {
      displayName: userProfile.displayName,
      currency: nextCurrency,
      monthlySavingsTarget: userProfile.monthlySavingsTarget,
      theme,
    })
      .then(() => {
        pushToast('success', 'Currency updated', `All amounts are now shown in ${nextCurrency}.`);
      })
      .catch((err) => {
        pushToast('error', 'Could not save currency', err instanceof Error ? err.message : undefined);
      });
  };

  const loadUserWorkspace = useCallback(
    async (user: User) => {
      setDataLoading(true);
      setProfileLoadError(null);
      try {
        let pendingName: string | null = null;
        try {
          pendingName = sessionStorage.getItem('finpulse_pending_name');
          if (pendingName) sessionStorage.removeItem('finpulse_pending_name');
        } catch {
          // Ignore storage error
        }
        const profile = await ensureUserProfile({
          uid: user.uid,
          displayName: user.displayName || pendingName,
          email: user.email,
        });
        setUserProfile(profile);
        if (profile.theme === 'dark' || profile.theme === 'light') {
          setTheme(profile.theme);
        }

        const [txs, bdgs, gls] = await Promise.all([
          fetchUserTransactions(user.uid),
          fetchUserBudgets(user.uid),
          fetchUserGoals(user.uid),
        ]);
        setTransactions(txs);
        setBudgets(bdgs);
        setGoals(gls);
      } catch (err) {
        let msg = err instanceof Error ? err.message : 'Please refresh the page and try again.';
        try {
          const parsed = JSON.parse(msg) as { error?: string; operationType?: string; path?: string };
          if (parsed.error) {
            msg = `${parsed.operationType || 'read'} on ${parsed.path || 'account'}: ${parsed.error}`;
          }
        } catch {
          // Plain message
        }
        setProfileLoadError(msg);
        if (isQuotaError(err)) {
          pushToast(
            'error',
            'Firestore quota exceeded',
            'Daily free-tier limit reached. Quota resets at midnight Pacific time.'
          );
        } else {
          pushToast('error', 'Unable to load your account data', msg);
        }
      } finally {
        setDataLoading(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadUserWorkspace(user);
      } else {
        setUserProfile(null);
        setProfileLoadError(null);
        setTransactions([]);
        setBudgets([]);
        setGoals([]);
        setActiveSection('dashboard');
      }
    });
    return unsubscribe;
  }, [loadUserWorkspace]);

  // Derived budget & goal alerts
  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];
    const currentMonth = getCurrentYearMonth();
    const cur: CurrencyCode = userProfile?.currency || 'USD';

    const spentMap: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(currentMonth)) {
        spentMap[tx.category] = (spentMap[tx.category] || 0) + tx.amount;
      }
    }

    for (const b of budgets) {
      if (b.month !== currentMonth) continue;
      const spent = spentMap[b.category] || 0;
      const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      if (pct >= 100) {
        list.push({
          id: `budget_over_${b.id}`,
          severity: 'danger',
          title: `${b.category} budget exceeded`,
          message: `Spent ${formatCurrency(spent, cur)} of ${formatCurrency(b.limit, cur)} (${pct}%).`,
          section: 'budgets',
        });
      } else if (pct >= b.alertThreshold) {
        list.push({
          id: `budget_warn_${b.id}`,
          severity: 'warning',
          title: `${b.category} nearing limit`,
          message: `You have used ${pct}% of your ${formatCurrency(b.limit, cur)} limit.`,
          section: 'budgets',
        });
      }
    }

    for (const g of goals) {
      if (g.currentAmount >= g.targetAmount) {
        list.push({
          id: `goal_done_${g.id}`,
          severity: 'info',
          title: `Goal achieved: ${g.title}`,
          message: `Reached ${formatCurrency(g.currentAmount, cur)} target.`,
          section: 'goals',
        });
      }
    }

    return list;
  }, [transactions, budgets, goals, userProfile]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      pushToast('info', 'Signed out', 'You have been securely logged out of FinPulse.');
    } catch (err) {
      pushToast('error', 'Logout failed', err instanceof Error ? err.message : undefined);
    }
  };

  const openAddTransaction = (type: TransactionType = 'expense', lockType = false) => {
    setEditingTx(null);
    setTxModalType(type);
    setTxModalLockType(lockType);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setTxModalType(tx.type);
    setTxModalLockType(true);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = async (data: TransactionInput, existingId?: string) => {
    if (!firebaseUser) return;
    if (existingId) {
      await updateTransaction(firebaseUser.uid, existingId, data);
      setTransactions((prev) =>
        prev
          .map((t) => (t.id === existingId ? { ...t, ...data } : t))
          .sort((a, b) => b.date.localeCompare(a.date))
      );
      pushToast('success', `${data.type === 'income' ? 'Income' : 'Expense'} updated`, data.description);
    } else {
      const id = await addTransaction(firebaseUser.uid, data);
      setTransactions((prev) =>
        [{ id, ownerId: firebaseUser.uid, ...data }, ...prev].sort((a, b) =>
          b.date.localeCompare(a.date)
        )
      );
      pushToast('success', `${data.type === 'income' ? 'Income' : 'Expense'} recorded`, data.description);
    }
  };

  const handleImportTransactions = async (items: TransactionInput[]) => {
    if (!firebaseUser) return;
    const created = await importTransactionsBatch(firebaseUser.uid, items);
    setTransactions((prev) =>
      [...created, ...prev].sort((a, b) => b.date.localeCompare(a.date))
    );
    pushToast(
      'success',
      'Bank statement imported',
      `Added ${created.length} transaction${created.length === 1 ? '' : 's'} to your account.`
    );
  };

  const handleSaveBudget = async (data: BudgetInput) => {
    if (!firebaseUser) return;
    const id = await upsertBudget(firebaseUser.uid, data);
    setBudgets((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      const next: BudgetRecord = { id, ownerId: firebaseUser.uid, ...data };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = next;
        return copy;
      }
      return [...prev, next];
    });
    pushToast('success', 'Budget saved', `${data.category} limit updated for ${data.month}.`);
  };

  const handleSaveGoal = async (data: GoalInput, existingId?: string) => {
    if (!firebaseUser) return;
    if (existingId) {
      await updateSavingsGoal(firebaseUser.uid, existingId, data);
      setGoals((prev) =>
        prev
          .map((g) => (g.id === existingId ? { ...g, ...data } : g))
          .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      );
      pushToast('success', 'Savings goal updated', data.title);
    } else {
      const id = await addSavingsGoal(firebaseUser.uid, data);
      setGoals((prev) =>
        [...prev, { id, ownerId: firebaseUser.uid, ...data }].sort((a, b) =>
          a.targetDate.localeCompare(b.targetDate)
        )
      );
      pushToast('success', 'Savings goal created', data.title);
    }
  };

  const handleContributeGoal = async (goalId: string, newCurrentAmount: number) => {
    if (!firebaseUser) return;
    try {
      await contributeToGoal(firebaseUser.uid, goalId, newCurrentAmount);
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? { ...g, currentAmount: newCurrentAmount } : g))
      );
      pushToast('success', 'Savings updated', 'Contribution added to your goal.');
    } catch (err) {
      pushToast('error', 'Update failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleConfirmDelete = async () => {
    if (!firebaseUser || !deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'transaction') {
        await deleteTransaction(firebaseUser.uid, deleteTarget.id);
        setTransactions((prev) => prev.filter((t) => t.id !== deleteTarget.id));
        pushToast('success', 'Transaction deleted', deleteTarget.label);
      } else if (deleteTarget.kind === 'budget') {
        await deleteBudget(firebaseUser.uid, deleteTarget.id);
        setBudgets((prev) => prev.filter((b) => b.id !== deleteTarget.id));
        pushToast('success', 'Budget removed', deleteTarget.label);
      } else {
        await deleteSavingsGoal(firebaseUser.uid, deleteTarget.id);
        setGoals((prev) => prev.filter((g) => g.id !== deleteTarget.id));
        pushToast('success', 'Savings goal deleted', deleteTarget.label);
      }
      setDeleteTarget(null);
    } catch (err) {
      pushToast('error', 'Delete failed', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateProfile = async (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlySavingsTarget: number;
    theme: ThemeMode;
  }) => {
    if (!firebaseUser) return;
    try {
      await updateUserProfilePrefs(firebaseUser.uid, updates);
      setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      pushToast('success', 'Profile saved', 'Your account preferences have been updated.');
    } catch (err) {
      pushToast('error', 'Save failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleSeedDemo = async () => {
    if (!firebaseUser || !userProfile) return;
    setSeeding(true);
    try {
      await seedDemoDataOnce(firebaseUser.uid, userProfile.demoSeeded);
      const [txs, bdgs, gls] = await Promise.all([
        fetchUserTransactions(firebaseUser.uid),
        fetchUserBudgets(firebaseUser.uid),
        fetchUserGoals(firebaseUser.uid),
      ]);
      setUserProfile((prev) => (prev ? { ...prev, demoSeeded: true } : prev));
      setTransactions(txs);
      setBudgets(bdgs);
      setGoals(gls);
      pushToast(
        'success',
        'Sample data loaded',
        'Added 6 transactions, 2 monthly budgets, and 2 savings goals.'
      );
    } catch (err) {
      pushToast('error', 'Could not load sample data', err instanceof Error ? err.message : undefined);
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-navy-900 dark:border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Loading FinPulse...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <AuthScreen theme={theme} onToggleTheme={handleToggleTheme} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!userProfile) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
            {profileLoadError ? (
              <>
                <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  Could not load your FinPulse account
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 break-words leading-relaxed">
                  {profileLoadError}
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void loadUserWorkspace(firebaseUser)}
                    className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="w-8 h-8 border-2 border-navy-900 dark:border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Loading your dashboard...
                </p>
              </>
            )}
          </div>
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        userProfile={userProfile}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onChangeCurrency={handleChangeCurrency}
        onLogout={() => void handleLogout()}
        onOpenQuickAdd={() => openAddTransaction('expense', false)}
        notifications={notifications}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            userProfile={userProfile}
            transactions={transactions}
            budgets={budgets}
            goals={goals}
            loading={dataLoading}
            theme={theme}
            seeding={seeding}
            onSeedDemo={handleSeedDemo}
            onNavigate={setActiveSection}
            onAddTransaction={(type) => openAddTransaction(type, false)}
            onEditTransaction={openEditTransaction}
            onDeleteTransaction={(tx) =>
              setDeleteTarget({ kind: 'transaction', id: tx.id, label: tx.description })
            }
            onOpenImport={() => setImportModalOpen(true)}
          />
        )}

        {activeSection === 'income' && (
          <TransactionsView
            mode="income"
            transactions={transactions}
            currency={userProfile.currency}
            loading={dataLoading}
            onAdd={() => openAddTransaction('income', true)}
            onEdit={openEditTransaction}
            onDelete={(tx) =>
              setDeleteTarget({ kind: 'transaction', id: tx.id, label: tx.description })
            }
            onOpenImport={() => setImportModalOpen(true)}
          />
        )}

        {activeSection === 'expenses' && (
          <TransactionsView
            mode="expense"
            transactions={transactions}
            currency={userProfile.currency}
            loading={dataLoading}
            onAdd={() => openAddTransaction('expense', true)}
            onEdit={openEditTransaction}
            onDelete={(tx) =>
              setDeleteTarget({ kind: 'transaction', id: tx.id, label: tx.description })
            }
            onOpenImport={() => setImportModalOpen(true)}
          />
        )}

        {activeSection === 'budgets' && (
          <BudgetPlannerView
            budgets={budgets}
            transactions={transactions}
            currency={userProfile.currency}
            loading={dataLoading}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={(b) =>
              setDeleteTarget({
                kind: 'budget',
                id: b.id,
                label: `${b.category} (${b.month})`,
              })
            }
          />
        )}

        {activeSection === 'goals' && (
          <SavingsGoalsView
            goals={goals}
            currency={userProfile.currency}
            loading={dataLoading}
            onSaveGoal={handleSaveGoal}
            onContributeGoal={handleContributeGoal}
            onDeleteGoal={(g) => setDeleteTarget({ kind: 'goal', id: g.id, label: g.title })}
          />
        )}

        {activeSection === 'literacy' && <LiteracyView />}

        {activeSection === 'calculators' && (
          <CalculatorsView currency={userProfile.currency} theme={theme} />
        )}

        {activeSection === 'reports' && (
          <ReportsView
            transactions={transactions}
            currency={userProfile.currency}
            theme={theme}
          />
        )}

        {activeSection === 'profile' && (
          <ProfileView
            userProfile={userProfile}
            theme={theme}
            seeding={seeding}
            onToggleTheme={handleToggleTheme}
            onUpdateProfile={handleUpdateProfile}
            onSeedDemo={handleSeedDemo}
            onNotify={pushToast}
          />
        )}
      </AppShell>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        defaultType={txModalType}
        editing={editingTx}
        currency={userProfile.currency}
        lockType={txModalLockType}
        onSave={handleSaveTransaction}
      />

      <ImportCsvModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        currency={userProfile.currency}
        existingTransactions={transactions}
        onImport={handleImportTransactions}
      />

      {/* Custom Delete Confirmation Modal (avoids window.confirm) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Deletion"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-900 dark:text-white">{deleteTarget?.label}</strong>?
                Dashboard totals and charts will update immediately.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinPulseApp />
    </ErrorBoundary>
  );
}
