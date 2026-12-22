import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  autoCategorize,
  buildPreviewRows,
  detectCsvSheet,
  downloadSampleBankCsv,
  guessColumnMapping,
  type CsvColumnMapping,
  type ParsedCsvSheet,
  type PreviewTransactionRow,
} from '../lib/csvImport';
import { formatCurrency } from '../lib/formatters';
import type { TransactionInput } from '../lib/firestoreService';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CurrencyCode,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionType,
} from '../types/finance';
import { Modal } from './Modal';

interface ImportCsvModalProps {
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  existingTransactions: TransactionRecord[];
  onImport: (items: TransactionInput[]) => Promise<void>;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export function ImportCsvModal({
  open,
  onClose,
  currency,
  existingTransactions,
  onImport,
}: ImportCsvModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [sheet, setSheet] = useState<ParsedCsvSheet | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [showMapper, setShowMapper] = useState(false);
  const [rows, setRows] = useState<PreviewTransactionRow[]>([]);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const resetAll = () => {
    setFileName('');
    setSheet(null);
    setMapping(null);
    setShowMapper(false);
    setRows([]);
    setError('');
    setDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    resetAll();
    onClose();
  };

  const applyMapping = (nextSheet: ParsedCsvSheet, nextMap: CsvColumnMapping) => {
    setMapping(nextMap);
    const built = buildPreviewRows(nextSheet, nextMap, existingTransactions);
    setRows(built);
  };

  const processFile = async (file: File) => {
    setError('');
    if (!/\.(csv|txt|tsv)$/i.test(file.name)) {
      setError('Please upload a CSV bank statement file (.csv). If your bank gives Excel or PDF, export/save it as CSV first.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File is too large. Please upload a CSV file smaller than 5 MB.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = detectCsvSheet(text);
      if (parsed.headers.length < 2 || parsed.rows.length === 0) {
        setError('Could not find transaction rows in this CSV file. Check that it contains a header row and at least one transaction.');
        return;
      }

      const guessed = guessColumnMapping(parsed.headers, parsed.rows);
      setFileName(file.name);
      setSheet(parsed);
      applyMapping(parsed, guessed);

      // Automatically open column mapper if key columns were not detected
      const missingKey =
        guessed.dateCol < 0 ||
        (guessed.amountCol < 0 && guessed.debitCol < 0 && guessed.creditCol < 0);
      setShowMapper(missingKey);
    } catch {
      setError('Unable to read this file. Please try re-exporting it as UTF-8 CSV.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const updateMappingField = (patch: Partial<CsvColumnMapping>) => {
    if (!sheet || !mapping) return;
    const next = { ...mapping, ...patch };
    // Ensure mutually exclusive single amount vs debit/credit
    if ('amountCol' in patch && patch.amountCol !== undefined && patch.amountCol >= 0) {
      next.debitCol = -1;
      next.creditCol = -1;
    } else if (
      ('debitCol' in patch && patch.debitCol !== undefined && patch.debitCol >= 0) ||
      ('creditCol' in patch && patch.creditCol !== undefined && patch.creditCol >= 0)
    ) {
      next.amountCol = -1;
    }
    applyMapping(sheet, next);
  };

  const toggleRow = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId && !r.issue ? { ...r, selected: !r.selected } : r))
    );
  };

  const toggleAllValid = (checked: boolean) => {
    setRows((prev) =>
      prev.map((r) => (r.issue ? r : { ...r, selected: checked }))
    );
  };

  const changeRowType = (rowId: string, nextType: TransactionType) => {
    setRows((prev) =>
      prev.map((r) =>
        r.rowId === rowId
          ? {
              ...r,
              type: nextType,
              category: autoCategorize(r.description, nextType),
            }
          : r
      )
    );
  };

  const changeRowCategory = (rowId: string, nextCategory: TransactionCategory) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, category: nextCategory } : r))
    );
  };

  const summary = useMemo(() => {
    const selected = rows.filter((r) => r.selected && !r.issue);
    const income = selected
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + r.amount, 0);
    const expense = selected
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + r.amount, 0);
    const duplicates = rows.filter((r) => r.isDuplicate).length;
    const invalid = rows.filter((r) => Boolean(r.issue)).length;
    const allValidSelected =
      rows.some((r) => !r.issue) && rows.filter((r) => !r.issue).every((r) => r.selected);
    return {
      selectedCount: selected.length,
      income,
      expense,
      duplicates,
      invalid,
      allValidSelected,
    };
  }, [rows]);

  const handleConfirmImport = async () => {
    const toImport = rows.filter((r) => r.selected && !r.issue);
    if (toImport.length === 0) {
      setError('Select at least one valid transaction row to import.');
      return;
    }

    setError('');
    setImporting(true);
    try {
      const payload: TransactionInput[] = toImport.map((r) => ({
        type: r.type,
        amount: r.amount,
        category: r.category,
        description: r.description,
        date: r.date,
        paymentMethod: r.paymentMethod,
      }));
      await onImport(payload);
      resetAll();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import transactions.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import Bank Statement (CSV)"
      subtitle="Parsed privately in your browser — review every row before saving to your account."
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!sheet || !mapping ? (
          <>
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors cursor-pointer ${
                dragging
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-navy-700 dark:hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.tsv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file);
                }}
              />
              <div className="w-12 h-12 rounded-2xl bg-navy-900/10 dark:bg-emerald-500/15 text-navy-900 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Click to upload or drag &amp; drop your bank CSV file
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
                Supports single Amount columns or separate Debit &amp; Credit columns, multiple
                date formats, and bank headers automatically.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Want to test with a sample bank statement?
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Download a realistic 8-row CSV statement and upload it right here.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={downloadSampleBankCsv}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Sample CSV
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {/* Loaded File Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {fileName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {rows.length} rows detected
                    {summary.duplicates > 0 ? ` · ${summary.duplicates} possible duplicate(s) skipped` : ''}
                    {summary.invalid > 0 ? ` · ${summary.invalid} invalid row(s)` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowMapper((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {showMapper ? 'Hide Columns' : 'Map Columns'}
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Change File
                </button>
              </div>
            </div>

            {/* Optional Column Mapper */}
            {showMapper && (
              <div className="grid sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Date Column
                  </label>
                  <select
                    value={mapping.dateCol}
                    onChange={(e) => updateMappingField({ dateCol: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={-1}>— Not mapped —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Description Column
                  </label>
                  <select
                    value={mapping.descriptionCol}
                    onChange={(e) => updateMappingField({ descriptionCol: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={-1}>— Default note —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Date Format Order
                  </label>
                  <select
                    value={mapping.dateOrder}
                    onChange={(e) => updateMappingField({ dateOrder: e.target.value as 'DMY' | 'MDY' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="DMY">DD/MM/YYYY (India/UK/EU)</option>
                    <option value="MDY">MM/DD/YYYY (US)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Single Amount Column
                  </label>
                  <select
                    value={mapping.amountCol}
                    onChange={(e) => updateMappingField({ amountCol: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={-1}>— Use Debit / Credit —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Debit / Withdrawal
                  </label>
                  <select
                    value={mapping.debitCol}
                    onChange={(e) => updateMappingField({ debitCol: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={-1}>— None —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Credit / Deposit
                  </label>
                  <select
                    value={mapping.creditCol}
                    onChange={(e) => updateMappingField({ creditCol: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value={-1}>— None —</option>
                    {sheet.headers.map((h, i) => (
                      <option key={i} value={i}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Preview Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3 w-8">
                        <input
                          type="checkbox"
                          checked={summary.allValidSelected}
                          onChange={(e) => toggleAllValid(e.target.checked)}
                          aria-label="Select all valid rows"
                          className="accent-emerald-600 cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-2">Date</th>
                      <th className="py-2.5 px-2">Description</th>
                      <th className="py-2.5 px-2">Type</th>
                      <th className="py-2.5 px-2">Category</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((r) => {
                      const cats = r.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                      return (
                        <tr
                          key={r.rowId}
                          className={
                            r.issue
                              ? 'bg-red-50/40 dark:bg-red-950/20 opacity-70'
                              : r.selected
                                ? 'bg-white dark:bg-slate-900'
                                : 'bg-slate-50/50 dark:bg-slate-900/40 opacity-65'
                          }
                        >
                          <td className="py-2 px-3">
                            <input
                              type="checkbox"
                              disabled={Boolean(r.issue)}
                              checked={r.selected}
                              onChange={() => toggleRow(r.rowId)}
                              aria-label={`Select ${r.description}`}
                              className="accent-emerald-600 cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {r.date}
                          </td>
                          <td className="py-2 px-2 max-w-[180px]">
                            <p className="truncate font-medium text-slate-900 dark:text-white">
                              {r.description}
                            </p>
                            {r.issue && (
                              <span className="text-[10px] text-red-600 dark:text-red-400">
                                {r.issue}
                              </span>
                            )}
                            {!r.issue && r.isDuplicate && (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400">
                                Possible duplicate
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <select
                              disabled={Boolean(r.issue)}
                              value={r.type}
                              onChange={(e) => changeRowType(r.rowId, e.target.value as TransactionType)}
                              className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-medium"
                            >
                              <option value="expense">Expense</option>
                              <option value="income">Income</option>
                            </select>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <select
                              disabled={Boolean(r.issue)}
                              value={r.category}
                              onChange={(e) =>
                                changeRowCategory(r.rowId, e.target.value as TransactionCategory)
                              }
                              className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                            >
                              {cats.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              r.type === 'income'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {r.amount > 0
                              ? `${r.type === 'income' ? '+' : '-'}${formatCurrency(r.amount, currency)}`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Summary & Submit */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {summary.selectedCount} selected
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  Income: {formatCurrency(summary.income, currency)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-red-700 dark:text-red-400">
                  Expenses: {formatCurrency(summary.expense, currency)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={importing}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || summary.selectedCount === 0}
                  onClick={() => void handleConfirmImport()}
                  className="px-5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {importing
                    ? 'Importing...'
                    : `Import ${summary.selectedCount} Transaction${summary.selectedCount === 1 ? '' : 's'}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
