import {
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type IncomeCategory,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionType,
} from '../types/finance';
import { getTodayIso, round2 } from './formatters';

export interface ParsedCsvSheet {
  headers: string[];
  rows: string[][];
  detectedHeaderIndex: number;
}

export interface CsvColumnMapping {
  dateCol: number;
  descriptionCol: number;
  amountCol: number; // -1 if using debit/credit
  debitCol: number; // -1 if using single amount
  creditCol: number; // -1 if using single amount
  typeCol: number; // -1 if inferred
  categoryCol: number; // -1 if auto-categorized
  methodCol: number; // -1 if default
  dateOrder: 'DMY' | 'MDY';
}

export interface PreviewTransactionRow {
  rowId: string;
  selected: boolean;
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  isDuplicate: boolean;
  issue?: string;
}

const MONTH_NAMES: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

/** RFC 4180-compatible CSV parser handling quotes, escaped quotes, CRLF, and BOM */
export function parseRawCsv(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

/** Auto-detects header row (handles bank statements with preamble lines) */
export function detectCsvSheet(text: string): ParsedCsvSheet {
  const allRows = parseRawCsv(text);
  if (allRows.length === 0) {
    return { headers: [], rows: [], detectedHeaderIndex: 0 };
  }

  const headerKeywords = /date|desc|narration|particular|memo|merchant|amount|debit|credit|withdraw|deposit|balance|type|category/i;
  let bestIdx = 0;
  let bestScore = -1;

  const limit = Math.min(12, allRows.length);
  for (let i = 0; i < limit; i++) {
    const r = allRows[i];
    if (r.length < 2) continue;
    const kwHits = r.filter((c) => headerKeywords.test(c)).length;
    const score = kwHits * 3 + Math.min(r.length, 8);
    if (kwHits >= 2 && score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const headers = allRows[bestIdx].map((h, i) => h || `Column ${i + 1}`);
  const colCount = headers.length;
  const rows = allRows.slice(bestIdx + 1).map((r) => {
    const padded = r.slice(0, colCount);
    while (padded.length < colCount) padded.push('');
    return padded;
  });

  return { headers, rows, detectedHeaderIndex: bestIdx };
}

function findCol(headers: string[], patterns: RegExp[], exclude: number[] = []): number {
  for (const pat of patterns) {
    const idx = headers.findIndex((h, i) => !exclude.includes(i) && pat.test(h.trim()));
    if (idx !== -1) return idx;
  }
  return -1;
}

export function guessColumnMapping(headers: string[], sampleRows: string[][]): CsvColumnMapping {
  const dateCol = findCol(headers, [/^txn.?date/i, /^trans.*date/i, /^value.?date/i, /^date$/i, /date/i]);
  const descriptionCol = findCol(
    headers,
    [/^description$/i, /narration/i, /particular/i, /merchant/i, /details/i, /memo/i, /desc/i, /payee/i],
    [dateCol].filter((i) => i >= 0)
  );
  const debitCol = findCol(
    headers,
    [/^debit$/i, /withdrawal/i, /debit\s*amount/i, /dr\b/i, /money\s*out/i, /paid\s*out/i],
    [dateCol, descriptionCol].filter((i) => i >= 0)
  );
  const creditCol = findCol(
    headers,
    [/^credit$/i, /deposit/i, /credit\s*amount/i, /cr\b/i, /money\s*in/i, /paid\s*in/i],
    [dateCol, descriptionCol, debitCol].filter((i) => i >= 0)
  );
  const amountCol =
    debitCol >= 0 && creditCol >= 0
      ? -1
      : findCol(
          headers,
          [/^amount$/i, /txn.*amount/i, /transaction.*amount/i, /amount/i, /^value$/i],
          [dateCol, descriptionCol, debitCol, creditCol].filter((i) => i >= 0)
        );
  const typeCol = findCol(
    headers,
    [/^type$/i, /dr\s*\/\s*cr/i, /cr\s*\/\s*dr/i, /txn.*type/i, /entry.*type/i],
    [dateCol, descriptionCol, amountCol, debitCol, creditCol].filter((i) => i >= 0)
  );
  const categoryCol = findCol(
    headers,
    [/^category$/i, /source/i, /tag/i],
    [dateCol, descriptionCol, amountCol, debitCol, creditCol, typeCol].filter((i) => i >= 0)
  );
  const methodCol = findCol(
    headers,
    [/payment\s*method/i, /^method$/i, /mode/i, /channel/i],
    [dateCol, descriptionCol, amountCol, debitCol, creditCol, typeCol, categoryCol].filter((i) => i >= 0)
  );

  // Infer DMY vs MDY from sample dates if ambiguous
  let dateOrder: 'DMY' | 'MDY' = 'DMY';
  if (dateCol >= 0) {
    let mdyVotes = 0;
    let dmyVotes = 0;
    for (const r of sampleRows.slice(0, 30)) {
      const m = (r[dateCol] || '').trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
      if (!m) continue;
      const a = Number(m[1]);
      const b = Number(m[2]);
      if (a > 12 && b <= 12) dmyVotes++;
      if (b > 12 && a <= 12) mdyVotes++;
    }
    if (mdyVotes > dmyVotes) dateOrder = 'MDY';
  }

  return {
    dateCol,
    descriptionCol,
    amountCol,
    debitCol,
    creditCol,
    typeCol,
    categoryCol,
    methodCol,
    dateOrder,
  };
}

export function parseBankDate(raw: string, dateOrder: 'DMY' | 'MDY' = 'DMY'): string | null {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (!s) return null;

  // Strip time portion if present (e.g. "2026-12-01 14:22:00" or "2026-12-01T14:22:00Z")
  const datePart = s.split(/[T ]/)[0];

  // ISO: YYYY-MM-DD or YYYY/MM/DD
  let m = datePart.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1990 && y <= 2100) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YY
  m = datePart.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;

    let d = dateOrder === 'DMY' ? first : second;
    let mo = dateOrder === 'DMY' ? second : first;
    // Handle obvious overflow automatically
    if (mo > 12 && d <= 12) {
      const tmp = mo;
      mo = d;
      d = tmp;
    }
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y >= 1990 && y <= 2100) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // "12 Dec 2026" or "12-Dec-2026"
  m = s.match(/^(\d{1,2})[\s/-]([a-zA-Z]+)[\s,/-]+(\d{2,4})/);
  if (m) {
    const d = Number(m[1]);
    const moStr = MONTH_NAMES[m[2].toLowerCase()];
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (moStr && d >= 1 && d <= 31) {
      return `${y}-${moStr}-${String(d).padStart(2, '0')}`;
    }
  }

  // "Dec 12, 2026"
  m = s.match(/^([a-zA-Z]+)[\s-]+(\d{1,2})[\s,/-]+(\d{2,4})/);
  if (m) {
    const moStr = MONTH_NAMES[m[1].toLowerCase()];
    const d = Number(m[2]);
    let y = Number(m[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (moStr && d >= 1 && d <= 31) {
      return `${y}-${moStr}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseBankAmount(raw: string): { value: number; isNegative: boolean; hintType?: TransactionType } | null {
  const s = (raw || '').trim();
  if (!s || s === '-' || s === '--') return null;

  let hintType: TransactionType | undefined;
  if (/\b(CR|CREDIT)\b/i.test(s)) hintType = 'income';
  if (/\b(DR|DEBIT)\b/i.test(s)) hintType = 'expense';

  const hasParens = /^\(.*\)$/.test(s);
  const cleaned = s
    .replace(/\b(CR|DR|CREDIT|DEBIT|INR|USD|EUR|GBP)\b/gi, '')
    .replace(/[$₹€£¥,()\s]/g, '');

  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num === 0) return null;

  return {
    value: round2(Math.abs(num)),
    isNegative: hasParens || num < 0,
    hintType,
  };
}

export function autoCategorize(description: string, type: TransactionType): TransactionCategory {
  const d = description.toLowerCase();

  if (type === 'income') {
    if (/salary|payroll|stipend|wage|paycheck/.test(d)) return 'Salary';
    if (/freelance|consulting|client|upwork|fiverr|contract/.test(d)) return 'Freelance';
    if (/dividend|interest|mutual|stock|etf|bond|yield|equity/.test(d)) return 'Investments';
    if (/scholar|grant|fellowship|award/.test(d)) return 'Scholarship';
    if (/rent\s*received|tenant|lease/.test(d)) return 'Rental';
    if (/gift|bonus|refund|cashback|reward/.test(d)) return 'Gift';
    if (/business|invoice|sales|revenue|merchant/.test(d)) return 'Business';
    return 'Other Income';
  }

  if (/swiggy|zomato|uber\s*eats|doordash|starbucks|cafe|coffee|restaurant|grocery|supermarket|mart|food|pizza|burger|dining|bakery|zepto|blinkit/.test(d)) {
    return 'Food';
  }
  if (/uber|ola|lyft|metro|bus|train|rail|irctc|flight|airlines|fuel|petrol|diesel|gas\s*station|parking|toll|cab|taxi|rapido/.test(d)) {
    return 'Transport';
  }
  if (/tuition|college|university|school|udemy|coursera|book|exam|course|library|stationery|education|workshop/.test(d)) {
    return 'Education';
  }
  if (/electric|power|water|internet|wifi|broadband|fiber|jio|airtel|verizon|phone|mobile|recharge|rent|utility|bill|insurance|emi/.test(d)) {
    return 'Bills';
  }
  if (/pharmacy|hospital|clinic|doctor|medical|medicine|health|dental|lab|apollo|diagnostic/.test(d)) {
    return 'Healthcare';
  }
  if (/netflix|spotify|prime\s*video|hotstar|movie|cinema|bookmyshow|game|steam|concert|ticket|youtube|subscription/.test(d)) {
    return 'Entertainment';
  }
  if (/amazon|flipkart|myntra|walmart|target|ikea|zara|nike|mall|clothing|shoes|electronics|shop|store|ajio/.test(d)) {
    return 'Shopping';
  }
  return 'Others';
}

function normalizePaymentMethod(raw: string, description: string): PaymentMethod {
  const combined = `${raw} ${description}`.toLowerCase();
  if (/upi|gpay|phonepe|paytm|bhim/.test(combined)) return 'UPI';
  if (/credit\s*card|\bcc\b/.test(combined)) return 'Credit Card';
  if (/debit\s*card|pos|atm|card/.test(combined)) return 'Debit Card';
  if (/neft|rtgs|imps|wire|bank|ach|transfer|net\s*banking/.test(combined)) return 'Bank Transfer';
  if (/wallet|paypal|venmo|apple\s*pay/.test(combined)) return 'Wallet';
  if (/cash|withdrawal/.test(combined)) return 'Cash';

  const exact = (PAYMENT_METHODS as readonly string[]).find(
    (m) => m.toLowerCase() === raw.trim().toLowerCase()
  );
  return (exact as PaymentMethod) || 'Bank Transfer';
}

function normalizeCategory(raw: string, type: TransactionType, description: string): TransactionCategory {
  const clean = raw.trim().toLowerCase();
  const list = type === 'income' ? (INCOME_CATEGORIES as readonly string[]) : (EXPENSE_CATEGORIES as readonly string[]);
  const exact = list.find((c) => c.toLowerCase() === clean);
  if (exact) return exact as ExpenseCategory | IncomeCategory;
  return autoCategorize(description, type);
}

export function buildPreviewRows(
  sheet: ParsedCsvSheet,
  mapping: CsvColumnMapping,
  existingTransactions: TransactionRecord[]
): PreviewTransactionRow[] {
  const existingKeys = new Set(
    existingTransactions.map(
      (t) => `${t.date}|${t.type}|${round2(t.amount)}|${t.description.trim().toLowerCase().slice(0, 40)}`
    )
  );

  return sheet.rows.map((row, idx) => {
    const rawDate = mapping.dateCol >= 0 ? row[mapping.dateCol] || '' : '';
    const parsedDate = parseBankDate(rawDate, mapping.dateOrder);

    const rawDesc =
      mapping.descriptionCol >= 0
        ? (row[mapping.descriptionCol] || '').trim()
        : '';
    const description = (rawDesc || 'Bank transaction').slice(0, FIELD_LIMITS.DESCRIPTION_MAX);

    let type: TransactionType = 'expense';
    let amount = 0;

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const debit = mapping.debitCol >= 0 ? parseBankAmount(row[mapping.debitCol] || '') : null;
      const credit = mapping.creditCol >= 0 ? parseBankAmount(row[mapping.creditCol] || '') : null;
      if (credit && credit.value > 0 && (!debit || debit.value === 0)) {
        type = 'income';
        amount = credit.value;
      } else if (debit && debit.value > 0) {
        type = 'expense';
        amount = debit.value;
      }
    } else if (mapping.amountCol >= 0) {
      const parsed = parseBankAmount(row[mapping.amountCol] || '');
      if (parsed) {
        amount = parsed.value;
        if (mapping.typeCol >= 0) {
          const tRaw = (row[mapping.typeCol] || '').trim().toLowerCase();
          if (/income|credit|\bcr\b|deposit|inflow|\+/.test(tRaw)) type = 'income';
          else if (/expense|debit|\bdr\b|withdraw|outflow|-/.test(tRaw)) type = 'expense';
          else type = parsed.hintType || (parsed.isNegative ? 'expense' : 'income');
        } else {
          type = parsed.hintType || (parsed.isNegative ? 'expense' : 'income');
        }
      }
    }

    const rawCat = mapping.categoryCol >= 0 ? row[mapping.categoryCol] || '' : '';
    const category = normalizeCategory(rawCat, type, description);

    const rawMethod = mapping.methodCol >= 0 ? row[mapping.methodCol] || '' : '';
    const paymentMethod = normalizePaymentMethod(rawMethod, description);

    let issue: string | undefined;
    if (!parsedDate) issue = 'Invalid or missing date';
    else if (amount <= 0 || amount > FIELD_LIMITS.AMOUNT_MAX) issue = 'Zero or invalid amount';

    const finalDate = parsedDate || getTodayIso();
    const dupKey = `${finalDate}|${type}|${round2(amount)}|${description.trim().toLowerCase().slice(0, 40)}`;
    const isDuplicate = !issue && existingKeys.has(dupKey);

    return {
      rowId: `csv_${idx}`,
      selected: !issue && !isDuplicate,
      date: finalDate,
      description,
      amount,
      type,
      category,
      paymentMethod,
      isDuplicate,
      issue,
    };
  });
}

export function downloadSampleBankCsv(): void {
  const today = new Date();
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const sample = [
    'Date,Description,Debit,Credit,Payment Method',
    `${ym}-01,Monthly Salary Credit,,3200.00,Bank Transfer`,
    `${ym}-02,Apartment Rent & Electricity,850.00,,Bank Transfer`,
    `${ym}-03,FreshMart Supermarket Groceries,124.50,,Debit Card`,
    `${ym}-04,Metro Card Recharge,45.00,,UPI`,
    `${ym}-05,Coursera Finance Course,49.00,,Credit Card`,
    `${ym}-06,Freelance Web Project,,480.00,Bank Transfer`,
    `${ym}-07,City Pharmacy Medicine,28.75,,UPI`,
    `${ym}-08,Netflix Monthly Subscription,15.99,,Credit Card`,
  ].join('\n');

  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'finpulse_sample_bank_statement.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
