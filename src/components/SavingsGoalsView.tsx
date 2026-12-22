import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import {
  daysUntil,
  formatCurrency,
  formatDisplayDate,
  getTodayIso,
} from '../lib/formatters';
import type { GoalInput } from '../lib/firestoreService';
import {
  CURRENCY_META,
  FIELD_LIMITS,
  GOAL_CATEGORIES,
  type CurrencyCode,
  type GoalCategory,
  type SavingsGoalRecord,
} from '../types/finance';
import { Modal } from './Modal';

interface SavingsGoalsViewProps {
  goals: SavingsGoalRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onSaveGoal: (data: GoalInput, existingId?: string) => Promise<void>;
  onContributeGoal: (goalId: string, newCurrentAmount: number) => Promise<void>;
  onDeleteGoal: (goal: SavingsGoalRecord) => void;
}

export function SavingsGoalsView({
  goals,
  currency,
  loading,
  onSaveGoal,
  onContributeGoal,
  onDeleteGoal,
}: SavingsGoalsViewProps) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoalRecord | null>(null);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Emergency Fund');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [contribGoal, setContribGoal] = useState<SavingsGoalRecord | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribSaving, setContribSaving] = useState(false);

  const summary = useMemo(() => {
    const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
    const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const remaining = Math.max(0, totalTarget - totalSaved);
    const completed = goals.filter((g) => g.currentAmount >= g.targetAmount).length;
    return { totalSaved, totalTarget, remaining, completed };
  }, [goals]);

  const openCreateModal = () => {
    setFormError('');
    setEditing(null);
    const future = new Date();
    future.setMonth(future.getMonth() + 6);
    setTitle('');
    setTargetAmount('');
    setCurrentAmount('0');
    setTargetDate(`${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`);
    setCategory('Emergency Fund');
    setNotes('');
    setGoalModalOpen(true);
  };

  const openEditModal = (goal: SavingsGoalRecord) => {
    setFormError('');
    setEditing(goal);
    setTitle(goal.title);
    setTargetAmount(String(goal.targetAmount));
    setCurrentAmount(String(goal.currentAmount));
    setTargetDate(goal.targetDate);
    setCategory(goal.category);
    setNotes(goal.notes || '');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const tAmt = Number(targetAmount);
    const cAmt = Number(currentAmount);
    if (!title.trim()) {
      setFormError('Please enter a goal name.');
      return;
    }
    if (!Number.isFinite(tAmt) || tAmt <= 0 || tAmt > FIELD_LIMITS.AMOUNT_MAX) {
      setFormError('Enter a target amount greater than 0.');
      return;
    }
    if (!Number.isFinite(cAmt) || cAmt < 0 || cAmt > FIELD_LIMITS.AMOUNT_MAX) {
      setFormError('Current savings must be 0 or higher.');
      return;
    }
    if (!targetDate) {
      setFormError('Choose a target date.');
      return;
    }

    setSaving(true);
    try {
      await onSaveGoal(
        {
          title: title.trim(),
          targetAmount: tAmt,
          currentAmount: cAmt,
          targetDate,
          category,
          notes: notes.trim(),
        },
        editing?.id
      );
      setGoalModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async (e: FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const add = Number(contribAmount);
    if (!Number.isFinite(add) || add <= 0) return;
    setContribSaving(true);
    try {
      await onContributeGoal(contribGoal.id, contribGoal.currentAmount + add);
      setContribGoal(null);
      setContribAmount('');
    } finally {
      setContribSaving(false);
    }
  };

  const symbol = CURRENCY_META[currency]?.symbol || '$';

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-56 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        <div className="grid sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="h-52 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-52 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Savings Goals
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Set targets, track progress percentage, and see exactly how much remains.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Savings Goal
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saved</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2 truncate">
            {formatCurrency(summary.totalSaved, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined Target</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2 truncate">
            {formatCurrency(summary.totalTarget, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining to Reach</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2 truncate">
            {formatCurrency(summary.remaining, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Goals Completed</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2">
            {summary.completed} / {goals.length}
          </p>
        </div>
      </div>

      {/* Goal Cards */}
      {goals.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No savings goals yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5 max-w-md mx-auto">
            Create a goal for your emergency fund, tuition, travel, or next big purchase to
            visualize your progress clearly.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Goal
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {goals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const completed = goal.currentAmount >= goal.targetAmount;
            const daysLeft = daysUntil(goal.targetDate);
            const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
            const suggestedMonthly = remaining > 0 ? remaining / monthsLeft : 0;

            return (
              <div
                key={goal.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {goal.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      Target {formatDisplayDate(goal.targetDate)}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1 truncate">
                      {goal.title}
                    </h3>
                    {goal.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                        {goal.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      aria-label={`Edit ${goal.title}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                      aria-label={`Delete ${goal.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold font-mono tabular-nums text-navy-900 dark:text-white">
                      {formatCurrency(goal.currentAmount, currency)}
                    </span>
                    <span className="text-xs font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {pct}% of {formatCurrency(goal.targetAmount, currency)}
                    </span>
                  </div>

                  <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    {completed ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Goal achieved
                      </span>
                    ) : (
                      <span className="tabular-nums">
                        <strong>{formatCurrency(remaining, currency)}</strong> remaining
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5" />
                      {daysLeft > 0
                        ? `${daysLeft} days left`
                        : daysLeft === 0
                          ? 'Due today'
                          : `${Math.abs(daysLeft)} days past due`}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {completed
                      ? 'Keep it safely reserved'
                      : `Suggested: ${formatCurrency(suggestedMonthly, currency)}/mo`}
                  </p>
                  {!completed && (
                    <button
                      type="button"
                      onClick={() => {
                        setContribGoal(goal);
                        setContribAmount('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Add Funds
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editing ? 'Edit Savings Goal' : 'Create Savings Goal'}
        subtitle="Track progress automatically as you add savings over time."
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="goal-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Goal Name
            </label>
            <input
              id="goal-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.GOAL_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Emergency Fund"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goal-target"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Target Amount ({symbol})
              </label>
              <input
                id="goal-target"
                type="number"
                step="0.01"
                min="1"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="5000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="goal-current"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Current Savings ({symbol})
              </label>
              <input
                id="goal-current"
                type="number"
                step="0.01"
                min="0"
                required
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="goal-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Category
              </label>
              <select
                id="goal-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="goal-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Target Date
              </label>
              <input
                id="goal-date"
                type="date"
                min={editing ? undefined : getTodayIso()}
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Notes (optional)
            </label>
            <textarea
              id="goal-notes"
              rows={2}
              maxLength={FIELD_LIMITS.GOAL_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why this goal matters to you..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Funds Modal */}
      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`Add Savings to ${contribGoal?.title || ''}`}
        subtitle={
          contribGoal
            ? `Currently saved: ${formatCurrency(contribGoal.currentAmount, currency)} of ${formatCurrency(contribGoal.targetAmount, currency)}`
            : undefined
        }
        maxWidth="sm"
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div>
            <label
              htmlFor="contrib-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Contribution Amount ({symbol})
            </label>
            <input
              id="contrib-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              autoFocus
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              placeholder="100.00"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setContribGoal(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={contribSaving}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {contribSaving ? 'Updating...' : 'Add Funds'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
