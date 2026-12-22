import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  downloadTransactionsCsv,
  formatCurrency,
  formatShortMonth,
  getRecentMonths,
} from '../lib/formatters';
import {
  CATEGORY_COLORS,
  type CurrencyCode,
  type ThemeMode,
  type TransactionRecord,
} from '../types/finance';

interface ReportsViewProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  theme: ThemeMode;
}

type ReportPeriod = 'weekly' | 'monthly';

export function ReportsView({ transactions, currency, theme }: ReportsViewProps) {
  const [period, setPeriod] = useState<ReportPeriod>('monthly');

  const gridStroke = theme === 'dark' ? '#1e293b' : '#e2e8f0';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';

  const scopedTransactions = useMemo(() => {
    const now = new Date();
    const days = period === 'weekly' ? 7 : 30;
    const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    const cutoffIso = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
    return transactions.filter((t) => t.date >= cutoffIso);
  }, [transactions, period]);

  const summary = useMemo(() => {
    const income = scopedTransactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expenses = scopedTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const net = income - expenses;
    const rate = income > 0 ? Math.round((Math.max(0, net) / income) * 100) : 0;
    return { income, expenses, net, rate, count: scopedTransactions.length };
  }, [scopedTransactions]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of scopedTransactions) {
      if (tx.type === 'expense') {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
      }
    }
    const total = Object.values(map).reduce((s, v) => s + v, 0);
    return Object.entries(map)
      .map(([name, value]) => ({
        name,
        value: Math.round(value * 100) / 100,
        percent: total > 0 ? Math.round((value / total) * 1000) / 10 : 0,
        color: CATEGORY_COLORS[name] || '#64748b',
      }))
      .sort((a, b) => b.value - a.value);
  }, [scopedTransactions]);

  const comparisonData = useMemo(() => {
    if (period === 'weekly') {
      const now = new Date();
      return Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - idx));
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { weekday: 'short' });
        const inc = transactions
          .filter((t) => t.type === 'income' && t.date === iso)
          .reduce((s, t) => s + t.amount, 0);
        const exp = transactions
          .filter((t) => t.type === 'expense' && t.date === iso)
          .reduce((s, t) => s + t.amount, 0);
        return { label, Income: Math.round(inc * 100) / 100, Expenses: Math.round(exp * 100) / 100 };
      });
    }

    return getRecentMonths(6).map((ym) => {
      const inc = transactions
        .filter((t) => t.type === 'income' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      const exp = transactions
        .filter((t) => t.type === 'expense' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      return {
        label: formatShortMonth(ym),
        Income: Math.round(inc * 100) / 100,
        Expenses: Math.round(exp * 100) / 100,
      };
    });
  }, [transactions, period]);

  const savingsTrendData = useMemo(() => {
    return getRecentMonths(6).map((ym) => {
      const inc = transactions
        .filter((t) => t.type === 'income' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      const exp = transactions
        .filter((t) => t.type === 'expense' && t.date.startsWith(ym))
        .reduce((s, t) => s + t.amount, 0);
      return {
        month: formatShortMonth(ym),
        Savings: Math.round((inc - exp) * 100) / 100,
      };
    });
  }, [transactions]);

  const handleDownloadCsv = () => {
    const listToExport = period === 'weekly' ? scopedTransactions : transactions;
    downloadTransactionsCsv(listToExport, `finpulse_${period}_report.csv`);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Interactive spending breakdowns, cash flow trends, and downloadable CSV statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setPeriod('weekly')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                period === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Weekly (7d)
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                period === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly (30d)
            </button>
          </div>

          <button
            type="button"
            disabled={transactions.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {period === 'weekly' ? '7-Day Income' : '30-Day Income'}
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-2 truncate">
            {formatCurrency(summary.income, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {period === 'weekly' ? '7-Day Expenses' : '30-Day Expenses'}
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2 truncate">
            {formatCurrency(summary.expenses, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Cash Flow</p>
          <p
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-2 truncate ${
              summary.net < 0 ? 'text-red-700 dark:text-red-400' : 'text-navy-900 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(summary.net, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Savings Rate</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-2">
            {summary.rate}%
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Income vs. Expense ({period === 'weekly' ? 'Daily — Last 7 Days' : 'Last 6 Months'})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Compare money coming in against money spent
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 12 }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(Number(v), currency, true)} width={60} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                    borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="Income" fill="#16a34a" radius={[6, 6, 0, 0]} maxBarSize={34} />
                <Bar dataKey="Expenses" fill="#0a1f3d" radius={[6, 6, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Category Spending Share
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            {period === 'weekly' ? 'Last 7 days' : 'Last 30 days'} expense mix
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No expense records in this period yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Savings Trend & Category Breakdown Table */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Monthly Savings Trend
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Net savings (income minus expenses) across the last 6 months
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={savingsTrendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 12 }} axisLine={{ stroke: gridStroke }} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(Number(v), currency, true)} width={60} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), currency)}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                    borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Savings"
                  stroke="#16a34a"
                  fill="#16a34a"
                  fillOpacity={0.18}
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Category Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by total spent
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Record expenses to see category totals here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto max-h-72">
              {categoryBreakdown.map((item) => (
                <div
                  key={item.name}
                  className="px-6 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-medium text-slate-900 dark:text-white truncate">
                        {item.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 ml-3">
                        {formatCurrency(item.value, currency)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, item.percent)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 w-11 text-right shrink-0">
                    {item.percent}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
