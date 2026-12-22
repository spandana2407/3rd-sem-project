import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../lib/formatters';
import { CURRENCY_META, type CurrencyCode, type ThemeMode } from '../types/finance';

type CalculatorTab = 'simple' | 'compound' | 'savings' | 'budget';

interface CalculatorsViewProps {
  currency: CurrencyCode;
  theme: ThemeMode;
}

export function CalculatorsView({ currency, theme }: CalculatorsViewProps) {
  const [tab, setTab] = useState<CalculatorTab>('simple');
  const symbol = CURRENCY_META[currency]?.symbol || '$';
  const gridStroke = theme === 'dark' ? '#1e293b' : '#e2e8f0';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';

  // Simple Interest
  const [siPrincipal, setSiPrincipal] = useState('5000');
  const [siRate, setSiRate] = useState('7.5');
  const [siYears, setSiYears] = useState('5');

  const siResult = useMemo(() => {
    const p = Math.max(0, Number(siPrincipal) || 0);
    const r = Math.max(0, Number(siRate) || 0);
    const t = Math.max(0, Number(siYears) || 0);
    const interest = (p * r * t) / 100;
    const total = p + interest;
    return { principal: p, interest, total };
  }, [siPrincipal, siRate, siYears]);

  // Compound Interest
  const [ciPrincipal, setCiPrincipal] = useState('5000');
  const [ciRate, setCiRate] = useState('8');
  const [ciYears, setCiYears] = useState('10');
  const [ciFreq, setCiFreq] = useState('12');

  const ciResult = useMemo(() => {
    const p = Math.max(0, Number(ciPrincipal) || 0);
    const r = Math.max(0, Number(ciRate) || 0) / 100;
    const t = Math.max(1, Math.min(50, Math.round(Number(ciYears) || 1)));
    const n = Math.max(1, Number(ciFreq) || 12);

    const amount = p * Math.pow(1 + r / n, n * t);
    const interest = Math.max(0, amount - p);
    const series = Array.from({ length: t + 1 }, (_, year) => ({
      year: `Yr ${year}`,
      Value: Math.round(p * Math.pow(1 + r / n, n * year)),
      Principal: Math.round(p),
    }));
    return { principal: p, interest, total: amount, series };
  }, [ciPrincipal, ciRate, ciYears, ciFreq]);

  // Monthly Savings (Future Value of SIP / Recurring Deposit)
  const [msMonthly, setMsMonthly] = useState('300');
  const [msRate, setMsRate] = useState('7');
  const [msYears, setMsYears] = useState('10');

  const msResult = useMemo(() => {
    const pmt = Math.max(0, Number(msMonthly) || 0);
    const rAnnual = Math.max(0, Number(msRate) || 0) / 100;
    const years = Math.max(1, Math.min(50, Math.round(Number(msYears) || 1)));
    const rMonth = rAnnual / 12;
    const months = years * 12;

    const totalInvested = pmt * months;
    const futureValue =
      rMonth === 0 ? totalInvested : pmt * (((Math.pow(1 + rMonth, months) - 1) / rMonth) * (1 + rMonth));
    const interestEarned = Math.max(0, futureValue - totalInvested);

    const series = Array.from({ length: years + 1 }, (_, y) => {
      const m = y * 12;
      const contrib = pmt * m;
      const fv = rMonth === 0 ? contrib : pmt * (((Math.pow(1 + rMonth, m) - 1) / rMonth) * (1 + rMonth));
      return {
        year: `Yr ${y}`,
        Contributed: Math.round(contrib),
        Projected: Math.round(fv),
      };
    });

    return { totalInvested, interestEarned, futureValue, series };
  }, [msMonthly, msRate, msYears]);

  // Budget Planning (50/30/20 customizable)
  const [bpIncome, setBpIncome] = useState('3500');
  const [bpNeeds, setBpNeeds] = useState(50);
  const [bpWants, setBpWants] = useState(30);

  const bpResult = useMemo(() => {
    const income = Math.max(0, Number(bpIncome) || 0);
    const needsPct = Math.max(0, Math.min(100, bpNeeds));
    const wantsPct = Math.max(0, Math.min(100 - needsPct, bpWants));
    const savingsPct = Math.max(0, 100 - needsPct - wantsPct);

    const needsAmt = (income * needsPct) / 100;
    const wantsAmt = (income * wantsPct) / 100;
    const savingsAmt = (income * savingsPct) / 100;

    return {
      income,
      needsPct,
      wantsPct,
      savingsPct,
      needsAmt,
      wantsAmt,
      savingsAmt,
      annualSavings: savingsAmt * 12,
      pieData: [
        { name: 'Needs', value: Math.round(needsAmt), color: '#0a1f3d' },
        { name: 'Wants', value: Math.round(wantsAmt), color: '#2563eb' },
        { name: 'Savings & Debt', value: Math.round(savingsAmt), color: '#16a34a' },
      ],
    };
  }, [bpIncome, bpNeeds, bpWants]);

  const TABS: Array<{ id: CalculatorTab; label: string }> = [
    { id: 'simple', label: 'Simple Interest' },
    { id: 'compound', label: 'Compound Interest' },
    { id: 'savings', label: 'Monthly Savings' },
    { id: 'budget', label: 'Budget Planning' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          Financial Calculators
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Instant estimates for interest, compounding growth, recurring savings, and monthly budgeting.
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-navy-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Simple Interest */}
      {tab === 'simple' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Simple Interest Inputs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Formula: SI = (P × R × T) ÷ 100
              </p>
            </div>

            <div>
              <label htmlFor="si-p" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Principal Amount ({symbol})
              </label>
              <input
                id="si-p"
                type="number"
                min="0"
                value={siPrincipal}
                onChange={(e) => setSiPrincipal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label htmlFor="si-r" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Annual Interest Rate (%)
              </label>
              <input
                id="si-r"
                type="number"
                step="0.1"
                min="0"
                value={siRate}
                onChange={(e) => setSiRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label htmlFor="si-t" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Time Period (Years)
              </label>
              <input
                id="si-t"
                type="number"
                step="0.5"
                min="0"
                value={siYears}
                onChange={(e) => setSiYears(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Principal</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
                  {formatCurrency(siResult.principal, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-4">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">Total Interest</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
                  {formatCurrency(siResult.interest, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-navy-900 p-4 text-white">
                <p className="text-xs text-slate-300">Total Maturity Value</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1.5">
                  {formatCurrency(siResult.total, currency)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Principal vs. Interest Breakdown
              </p>
              <div className="w-full h-5 rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                <div
                  className="bg-navy-900 dark:bg-slate-500 h-full transition-all duration-300"
                  style={{
                    width: `${siResult.total > 0 ? (siResult.principal / siResult.total) * 100 : 100}%`,
                  }}
                />
                <div
                  className="bg-emerald-600 h-full transition-all duration-300"
                  style={{
                    width: `${siResult.total > 0 ? (siResult.interest / siResult.total) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  Principal ({siResult.total > 0 ? Math.round((siResult.principal / siResult.total) * 100) : 0}%)
                </span>
                <span>
                  Interest ({siResult.total > 0 ? Math.round((siResult.interest / siResult.total) * 100) : 0}%)
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-4 border-t border-slate-200 dark:border-slate-800">
              Simple interest grows linearly because interest is earned only on the original principal each year.
            </p>
          </div>
        </div>
      )}

      {/* Compound Interest */}
      {tab === 'compound' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Compound Interest Inputs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Formula: A = P (1 + r/n)^(nt)
              </p>
            </div>
            <div>
              <label htmlFor="ci-p" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Initial Principal ({symbol})
              </label>
              <input
                id="ci-p"
                type="number"
                min="0"
                value={ciPrincipal}
                onChange={(e) => setCiPrincipal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="ci-r" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Annual Rate (%)
              </label>
              <input
                id="ci-r"
                type="number"
                step="0.1"
                min="0"
                value={ciRate}
                onChange={(e) => setCiRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="ci-t" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Duration (Years)
              </label>
              <input
                id="ci-t"
                type="number"
                min="1"
                max="50"
                value={ciYears}
                onChange={(e) => setCiYears(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="ci-f" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Compounding Frequency
              </label>
              <select
                id="ci-f"
                value={ciFreq}
                onChange={(e) => setCiFreq(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <option value="1">Annually (1× / yr)</option>
                <option value="2">Semi-Annually (2× / yr)</option>
                <option value="4">Quarterly (4× / yr)</option>
                <option value="12">Monthly (12× / yr)</option>
              </select>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Starting Principal</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
                  {formatCurrency(ciResult.principal, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-4">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">Compound Interest</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
                  {formatCurrency(ciResult.interest, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-navy-900 p-4 text-white">
                <p className="text-xs text-slate-300">Future Value</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1.5">
                  {formatCurrency(ciResult.total, currency)}
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ciResult.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  <Area type="monotone" dataKey="Value" stroke="#16a34a" fill="#16a34a" fillOpacity={0.18} strokeWidth={2.5} />
                  <Area type="monotone" dataKey="Principal" stroke="#0a1f3d" fill="#0a1f3d" fillOpacity={0.08} strokeWidth={1.5} strokeDasharray="4 4" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Savings */}
      {tab === 'savings' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Monthly Savings Inputs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Recurring monthly contribution growth estimator
              </p>
            </div>
            <div>
              <label htmlFor="ms-pmt" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Monthly Deposit ({symbol})
              </label>
              <input
                id="ms-pmt"
                type="number"
                min="0"
                value={msMonthly}
                onChange={(e) => setMsMonthly(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="ms-rate" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Expected Annual Return (%)
              </label>
              <input
                id="ms-rate"
                type="number"
                step="0.25"
                min="0"
                value={msRate}
                onChange={(e) => setMsRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            <div>
              <label htmlFor="ms-years" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Saving Horizon (Years)
              </label>
              <input
                id="ms-years"
                type="number"
                min="1"
                max="50"
                value={msYears}
                onChange={(e) => setMsYears(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Contributed</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
                  {formatCurrency(msResult.totalInvested, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-4">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">Estimated Growth</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
                  {formatCurrency(msResult.interestEarned, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-navy-900 p-4 text-white">
                <p className="text-xs text-slate-300">Projected Balance</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1.5">
                  {formatCurrency(msResult.futureValue, currency)}
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={msResult.series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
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
                  <Area type="monotone" dataKey="Projected" stroke="#16a34a" fill="#16a34a" fillOpacity={0.2} strokeWidth={2.5} />
                  <Area type="monotone" dataKey="Contributed" stroke="#0a1f3d" fill="#0a1f3d" fillOpacity={0.12} strokeWidth={1.8} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Budget Planning Calculator */}
      {tab === 'budget' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                50 / 30 / 20 Budget Planner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Customize percentages to match your monthly income
              </p>
            </div>

            <div>
              <label htmlFor="bp-inc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Monthly Take-Home Income ({symbol})
              </label>
              <input
                id="bp-inc"
                type="number"
                min="0"
                value={bpIncome}
                onChange={(e) => setBpIncome(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <label htmlFor="bp-needs" className="text-slate-700 dark:text-slate-300">
                  Needs (Rent, Food, Bills)
                </label>
                <span className="font-mono tabular-nums text-navy-900 dark:text-white">
                  {bpResult.needsPct}%
                </span>
              </div>
              <input
                id="bp-needs"
                type="range"
                min={20}
                max={80}
                value={bpNeeds}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBpNeeds(val);
                  if (val + bpWants > 100) setBpWants(100 - val);
                }}
                className="w-full accent-navy-900 dark:accent-sky-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-1.5">
                <label htmlFor="bp-wants" className="text-slate-700 dark:text-slate-300">
                  Wants (Dining, Shopping, Leisure)
                </label>
                <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  {bpResult.wantsPct}%
                </span>
              </div>
              <input
                id="bp-wants"
                type="range"
                min={0}
                max={Math.max(0, 100 - bpResult.needsPct)}
                value={bpResult.wantsPct}
                onChange={(e) => setBpWants(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Savings &amp; Debt Repayment
              </span>
              <span className="font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {bpResult.savingsPct}% (auto-balanced)
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 grid sm:grid-cols-2 gap-6 items-center">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={bpResult.pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {bpResult.pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Needs ({bpResult.needsPct}%)
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {formatCurrency(bpResult.needsAmt, currency)}/mo
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Wants ({bpResult.wantsPct}%)
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1">
                  {formatCurrency(bpResult.wantsAmt, currency)}/mo
                </p>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40">
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Savings ({bpResult.savingsPct}%)
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatCurrency(bpResult.savingsAmt, currency)}/mo
                </p>
                <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 tabular-nums">
                  {formatCurrency(bpResult.annualSavings, currency)} saved per year
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
