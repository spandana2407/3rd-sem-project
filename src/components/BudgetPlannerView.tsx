import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  formatMonthLabel,
  getCurrentYearMonth,
} from '../lib/formatters';
import type { BudgetInput } from '../lib/firestoreService';
import {
  CURRENCY_META,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  type BudgetRecord,
  type CurrencyCode,
  type ExpenseCategory,
  type TransactionRecord,
} from '../types/finance';
import { Modal } from './Modal';

interface BudgetPlannerViewProps {
  budgets: BudgetRecord[];
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onSaveBudget: (data: BudgetInput) => Promise<void>;
  onDeleteBudget: (budget: BudgetRecord) => void;
}

export function BudgetPlannerView({
  budgets,
  transactions,
  currency,
  loading,
  onSaveBudget,
  onDeleteBudget,
}: BudgetPlannerViewProps) {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory>('Food');
  const [limitInput, setLimitInput] = useState('');
  const [thresholdInput, setThresholdInput] = useState('80');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const spentByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(selectedMonth)) {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
      }
    }
    return map;
  }, [transactions, selectedMonth]);

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const enrichedBudgets = useMemo(() => {
    return monthBudgets
      .map((b) => {
        const spent = spentByCategory[b.category] || 0;
        const remaining = b.limit - spent;
        const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
        const status: 'exceeded' | 'warning' | 'healthy' =
          pct >= 100 ? 'exceeded' : pct >= b.alertThreshold ? 'warning' : 'healthy';
        return { ...b, spent, remaining, pct, status };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [monthBudgets, spentByCategory]);

  const summary = useMemo(() => {
    const totalLimit = enrichedBudgets.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = enrichedBudgets.reduce((sum, b) => sum + b.spent, 0);
    const totalRemaining = totalLimit - totalSpent;
    const warningCount = enrichedBudgets.filter((b) => b.status === 'warning').length;
    const exceededCount = enrichedBudgets.filter((b) => b.status === 'exceeded').length;
    const overallPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    return { totalLimit, totalSpent, totalRemaining, warningCount, exceededCount, overallPct };
  }, [enrichedBudgets]);

  const openModalFor = (category?: ExpenseCategory, existing?: BudgetRecord) => {
    setFormError('');
    if (existing) {
      setEditingCategory(existing.category);
      setLimitInput(String(existing.limit));
      setThresholdInput(String(existing.alertThreshold));
    } else {
      const unused = EXPENSE_CATEGORIES.find(
        (cat) => !monthBudgets.some((b) => b.category === cat)
      );
      setEditingCategory(category || unused || 'Food');
      setLimitInput('');
      setThresholdInput('80');
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const lim = Number(limitInput);
    const thresh = Number(thresholdInput);
    if (!Number.isFinite(lim) || lim <= 0 || lim > FIELD_LIMITS.AMOUNT_MAX) {
      setFormError('Enter a valid monthly budget limit greater than 0.');
      return;
    }
    if (
      !Number.isFinite(thresh) ||
      thresh < FIELD_LIMITS.ALERT_THRESHOLD_MIN ||
      thresh > FIELD_LIMITS.ALERT_THRESHOLD_MAX
    ) {
      setFormError('Alert threshold must be between 50% and 100%.');
      return;
    }

    setSaving(true);
    try {
      await onSaveBudget({
        month: selectedMonth,
        category: editingCategory,
        limit: lim,
        alertThreshold: thresh,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const symbol = CURRENCY_META[currency]?.symbol || '$';
  const unbudgetedCategories = EXPENSE_CATEGORIES.filter(
    (cat) => !monthBudgets.some((b) => b.category === cat)
  );

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        <div className="grid sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Smart Budget Planner
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Category-wise spending limits for {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            aria-label="Select budget month"
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
          <button
            type="button"
            onClick={() => openModalFor()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Set Category Budget
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Planned Budget</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2 truncate">
            {formatCurrency(summary.totalLimit, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Budgeted Spend</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2 truncate">
            {formatCurrency(summary.totalSpent, currency)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {summary.overallPct}% used
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining Budget</p>
          <p
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-2 truncate ${
              summary.totalRemaining < 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(summary.totalRemaining, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Alerts Status</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white mt-2.5">
            {summary.exceededCount > 0
              ? `${summary.exceededCount} Exceeded · ${summary.warningCount} Near Limit`
              : summary.warningCount > 0
                ? `${summary.warningCount} Approaching Limit`
                : enrichedBudgets.length > 0
                  ? 'All Categories On Track'
                  : 'No Budgets Set'}
          </p>
        </div>
      </div>

      {/* Category Progress Cards */}
      {enrichedBudgets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No budgets created for {formatMonthLabel(selectedMonth)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5 max-w-md mx-auto">
            Assign spending limits for categories like Food, Bills, Shopping, and Transport to
            receive automatic alerts before you overspend.
          </p>
          <button
            type="button"
            onClick={() => openModalFor('Food')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Budget
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {enrichedBudgets.map((b) => {
            const barColor =
              b.status === 'exceeded'
                ? 'bg-red-600'
                : b.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600';
            return (
              <div
                key={b.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {b.category}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1 text-xs font-medium">
                      {b.status === 'exceeded' ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                          <span className="text-red-700 dark:text-red-400">
                            Budget exceeded by {formatCurrency(Math.abs(b.remaining), currency)}
                          </span>
                        </>
                      ) : b.status === 'warning' ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span className="text-amber-700 dark:text-amber-400">
                            Approaching limit ({b.alertThreshold}% alert)
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-400">On track</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openModalFor(b.category, b)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Edit ${b.category} budget`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBudget(b)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                      aria-label={`Delete ${b.category} budget`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">
                      Spent: <strong>{formatCurrency(b.spent, currency)}</strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Limit: {formatCurrency(b.limit, currency)} ({b.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, b.pct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {b.remaining >= 0
                      ? `${formatCurrency(b.remaining, currency)} remaining this month`
                      : `Over budget by ${formatCurrency(Math.abs(b.remaining), currency)}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-add Unbudgeted Categories */}
      {unbudgetedCategories.length > 0 && enrichedBudgets.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">
            Quick-add limits for remaining categories
          </p>
          <div className="flex flex-wrap gap-2">
            {unbudgetedCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => openModalFor(cat)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {cat}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Add/Edit Budget Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Set Budget · ${formatMonthLabel(selectedMonth)}`}
        subtitle="FinPulse compares your monthly expenses against this spending limit automatically."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="budget-cat"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Expense Category
            </label>
            <select
              id="budget-cat"
              value={editingCategory}
              onChange={(e) => setEditingCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="budget-limit"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Monthly Limit ({symbol})
            </label>
            <input
              id="budget-limit"
              type="number"
              step="0.01"
              min="1"
              max={FIELD_LIMITS.AMOUNT_MAX}
              required
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              placeholder="e.g., 450"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="budget-threshold"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Warning Alert Threshold
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-navy-800 dark:text-emerald-400">
                {thresholdInput}%
              </span>
            </div>
            <input
              id="budget-threshold"
              type="range"
              min={50}
              max={100}
              step={5}
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              className="w-full accent-emerald-600"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Get alerted when spending reaches {thresholdInput}% of your limit.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
