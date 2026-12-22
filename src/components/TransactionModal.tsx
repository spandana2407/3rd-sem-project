import { useEffect, useState, type FormEvent } from 'react';
import {
  CURRENCY_META,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type CurrencyCode,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionType,
} from '../types/finance';
import { getTodayIso } from '../lib/formatters';
import type { TransactionInput } from '../lib/firestoreService';
import { Modal } from './Modal';

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultType?: TransactionType;
  editing?: TransactionRecord | null;
  currency: CurrencyCode;
  lockType?: boolean;
  onSave: (data: TransactionInput, existingId?: string) => Promise<void>;
}

export function TransactionModal({
  open,
  onClose,
  defaultType = 'expense',
  editing = null,
  currency,
  lockType = false,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>(
    defaultType === 'income' ? 'Salary' : 'Food'
  );
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      setCategory(editing.category);
      setDescription(editing.description);
      setDate(editing.date);
      setPaymentMethod(editing.paymentMethod);
    } else {
      setType(defaultType);
      setAmount('');
      setCategory(defaultType === 'income' ? 'Salary' : 'Food');
      setDescription('');
      setDate(getTodayIso());
      setPaymentMethod(defaultType === 'income' ? 'Bank Transfer' : 'Debit Card');
    }
  }, [open, editing, defaultType]);

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeSwitch = (next: TransactionType) => {
    if (lockType) return;
    setType(next);
    const nextList = next === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!(nextList as readonly string[]).includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0 || num > FIELD_LIMITS.AMOUNT_MAX) {
      setError(`Enter a valid amount greater than 0.`);
      return;
    }
    if (!description.trim()) {
      setError('Please enter a short description or note.');
      return;
    }
    if (!date) {
      setError('Please choose a valid date.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          type,
          amount: num,
          category,
          description: description.trim(),
          date,
          paymentMethod,
        },
        editing?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSaving(false);
    }
  };

  const symbol = CURRENCY_META[currency]?.symbol || '$';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editing
          ? `Edit ${editing.type === 'income' ? 'Income' : 'Expense'}`
          : type === 'income'
            ? 'Add Income'
            : 'Add Expense'
      }
      subtitle="All dashboard balances, charts, and budgets update automatically."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!lockType && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                type === 'expense'
                  ? 'bg-white dark:bg-slate-900 text-red-700 dark:text-red-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                type === 'income'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Income
            </button>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Amount ({symbol})
            </label>
            <input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={FIELD_LIMITS.AMOUNT_MAX}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="tx-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Date
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tx-category"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {type === 'income' ? 'Income Source' : 'Expense Category'}
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tx-payment"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Payment Method
            </label>
            <select
              id="tx-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="tx-description"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Description
          </label>
          <input
            id="tx-description"
            type="text"
            required
            maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              type === 'income'
                ? 'e.g., Monthly salary deposit'
                : 'e.g., Weekly supermarket groceries'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 text-right tabular-nums">
            {description.length}/{FIELD_LIMITS.DESCRIPTION_MAX}
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : type === 'income' ? 'Add Income' : 'Add Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
