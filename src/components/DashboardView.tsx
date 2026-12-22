import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Database,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  formatShortMonth,
  getCurrentYearMonth,
  getRecentMonths,
} from '../lib/formatters';
import type {
  BudgetRecord,
  CurrencyCode,
  NavSection,
  SavingsGoalRecord,
  ThemeMode,
  TransactionRecord,
  UserProfile,
} from '../types/finance';

interface DashboardViewProps {
  userProfile: UserProfile;
  transactions: TransactionRecord[];
  budgets: BudgetRecord[];
  goals: SavingsGoalRecord[];
  loading: boolean;
  theme: ThemeMode;
  seeding: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onAddTransaction: (type: 'income' | 'expense') => void;
  onEditTransaction: (tx: TransactionRecord) => void;
  onDeleteTransaction: (tx: TransactionRecord) => void;
  onOpenImport: () => void;
}

export function DashboardView({
  userProfile,
  transactions,
  budgets,
  goals,
  loading,
  theme,
  seeding,
  onSeedDemo,
  onNavigate,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onOpenImport,
}: DashboardViewProps) {
  const currency: CurrencyCode = userProfile.currency || 'USD';
  const currentMonth = getCurrentYearMonth();

  const metrics = useMemo(() => {
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const availableBalance = totalIncome - totalExpenses;
    const totalSavings = goals.reduce((sum, g) => sum + g.currentAmount, 0);
    const totalGoalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

    const monthBudgets = budgets.filter((b) => b.month === currentMonth);
    const monthlyBudget = monthBudgets.reduce((sum, b) => sum + b.limit, 0);

    const monthIncome = transactions
      .filter((t) => t.type === 'income' && t.date.startsWith(currentMonth))
      .reduce((sum, t) => sum + t.amount, 0);
    const monthExpenses = transactions
      .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
      .reduce((sum, t) => sum + t.amount, 0);

    const monthSavings = Math.max(0, monthIncome - monthExpenses);
    const savingsRate = monthIncome > 0 ? Math.round((monthSavings / monthIncome) * 100) : 0;

    const categoryTotals: Record<string, number> = {};
    for (const t of transactions) {
      if (t.type === 'expense' && t.date.startsWith(currentMonth)) {
        categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
      }
    }
    let topCategory = 'None yet';
    let topCategoryAmount = 0;
    for (const [cat, amt] of Object.entries(categoryTotals)) {
      if (amt > topCategoryAmount) {
        topCategory = cat;
        topCategoryAmount = amt;
      }
    }

    const budgetedSpent = monthBudgets.reduce(
      (sum, b) => sum + (categoryTotals[b.category] || 0),
      0
    );
    const budgetPercent =
      monthlyBudget > 0 ? Math.min(999, Math.round((budgetedSpent / monthlyBudget) * 100)) : 0;

    return {
      totalIncome,
      totalExpenses,
      availableBalance,
      totalSavings,
      totalGoalTarget,
      monthlyBudget,
      monthIncome,
      monthExpenses,
      monthSavings,
      savingsRate,
      topCategory,
      topCategoryAmount,
      budgetedSpent,
      budgetPercent,
      monthBudgetCount: monthBudgets.length,
    };
  }, [transactions, budgets, goals, currentMonth]);

  const chartData = useMemo(() => {
    const months = getRecentMonths(6);
    return months.map((ym) => {
      const income = transactions
        .filter((t) => t.type === 'income' && t.date.startsWith(ym))
        .reduce((sum, t) => sum + t.amount, 0);
      const expense = transactions
        .filter((t) => t.type === 'expense' && t.date.startsWith(ym))
        .reduce((sum, t) => sum + t.amount, 0);
      return {
        month: formatShortMonth(ym),
        Income: Math.round(income * 100) / 100,
        Expenses: Math.round(expense * 100) / 100,
      };
    });
  }, [transactions]);

  const recentTransactions = transactions.slice(0, 6);
  const firstName = userProfile.displayName.split(/\s+/)[0] || 'there';

  const isEmpty = !loading && transactions.length === 0 && budgets.length === 0 && goals.length === 0;
  const gridStroke = theme === 'dark' ? '#1e293b' : '#e2e8f0';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Greeting & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Hello, {firstName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Financial overview and {formatMonthLabel(currentMonth)} summary
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction('income')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Onboarding Banner for New Users */}
      {isEmpty && (
        <div className="rounded-2xl border border-navy-200 dark:border-navy-700 bg-navy-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight">
              Welcome to FinPulse — let&apos;s set up your ledger
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Your account is completely private and currently empty. Start by recording your
              first income or expense, or load a curated sample dataset (6 transactions, 2 monthly
              budgets, and 2 savings goals) to explore all charts and alerts immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!userProfile.demoSeeded && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-navy-950 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Loading Sample Data...' : 'Load Sample Demo Data'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onAddTransaction('income')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/25 hover:bg-white/10 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Blank
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Income
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-3 truncate">
            {formatCurrency(metrics.totalIncome, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {formatCurrency(metrics.monthIncome, currency, true)} this month
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Expenses
            </span>
            <TrendingDown className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-3 truncate">
            {formatCurrency(metrics.totalExpenses, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {formatCurrency(metrics.monthExpenses, currency, true)} this month
          </p>
        </div>

        <div className="rounded-2xl bg-navy-900 dark:bg-emerald-950/60 border border-navy-800 dark:border-emerald-800/60 p-5 text-white">
          <span className="text-xs font-medium text-slate-300">Available Balance</span>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-3 truncate ${
              metrics.availableBalance < 0 ? 'text-red-300' : 'text-emerald-400'
            }`}
          >
            {formatCurrency(metrics.availableBalance, currency)}
          </p>
          <p className="text-xs text-slate-300 mt-1.5">
            {metrics.availableBalance >= 0 ? 'Positive net cash flow' : 'Expenses exceed income'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Savings
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-3 truncate">
            {formatCurrency(metrics.totalSavings, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {goals.length > 0
              ? `of ${formatCurrency(metrics.totalGoalTarget, currency, true)} goal target`
              : 'No active goals yet'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:col-span-2 lg:col-span-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Monthly Budget
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-3 truncate">
            {formatCurrency(metrics.monthlyBudget, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums flex items-center gap-1">
            {metrics.monthBudgetCount > 0 ? (
              <>
                {metrics.budgetPercent >= 100 && (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                )}
                <span>{metrics.budgetPercent}% utilized across {metrics.monthBudgetCount} categories</span>
              </>
            ) : (
              'Set limits in Budget Planner'
            )}
          </p>
        </div>
      </div>

      {/* Main Chart & Monthly Financial Summary */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Income vs. Expenses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Last 6 months comparison ({currency})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 dark:text-emerald-400 hover:underline cursor-pointer self-start sm:self-auto"
            >
              Full Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(Number(v), currency, true)}
                  width={64}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                    borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
                <Bar dataKey="Income" fill="#16a34a" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Expenses" fill="#0a1f3d" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Monthly Summary
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            {formatMonthLabel(currentMonth)} snapshot
          </p>

          <dl className="divide-y divide-slate-100 dark:divide-slate-800 flex-1 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Monthly Income</dt>
              <dd className="font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrency(metrics.monthIncome, currency)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Monthly Expenses</dt>
              <dd className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(metrics.monthExpenses, currency)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Net Saved This Month</dt>
              <dd className="font-semibold font-mono tabular-nums text-navy-900 dark:text-emerald-400">
                {formatCurrency(metrics.monthSavings, currency)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Savings Rate</dt>
              <dd className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {metrics.savingsRate}%
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Top Expense Category</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {metrics.topCategory}
                {metrics.topCategoryAmount > 0 && (
                  <span className="block text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 font-normal">
                    {formatCurrency(metrics.topCategoryAmount, currency)}
                  </span>
                )}
              </dd>
            </div>
          </dl>

          <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Budget Planner
            </button>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Savings Goals
            </button>
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest income and expense activity
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onNavigate('income')}
              className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              All Income
            </button>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-navy-800 dark:text-sky-400 hover:underline cursor-pointer"
            >
              All Expenses
            </button>
          </div>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No transactions recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Add your first income or expense to start tracking your finances.
            </p>
            <button
              type="button"
              onClick={() => onAddTransaction('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-6">Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-white max-w-[260px] truncate">
                      {tx.description}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {tx.category}
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                      <span className="text-xs">
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.paymentMethod}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-semibold font-mono tabular-nums whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          aria-label={`Edit ${tx.description}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                          aria-label={`Delete ${tx.description}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
