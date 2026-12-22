import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  GOAL_CATEGORIES,
  INCOME_CATEGORIES,
  PATTERNS,
  PAYMENT_METHODS,
  type BudgetRecord,
  type CurrencyCode,
  type ExpenseCategory,
  type GoalCategory,
  type PaymentMethod,
  type SavingsGoalRecord,
  type ThemeMode,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionType,
  type UserProfile,
} from '../types/finance';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generateBudgetDocId, getCurrentYearMonth, getTodayIso, round2 } from './formatters';

function assertNumberRange(val: number, min: number, max: number, label: string): number {
  const n = round2(Number(val));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return n;
}

function assertPositiveAmount(val: number, label: string): number {
  const n = round2(Number(val));
  if (!Number.isFinite(n) || n <= 0 || n > FIELD_LIMITS.AMOUNT_MAX) {
    throw new Error(`${label} must be greater than 0 and up to ${FIELD_LIMITS.AMOUNT_MAX.toLocaleString()}.`);
  }
  return n;
}

function clampString(val: string, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

// -----------------------------------------------------------------------------
// User Profile Operations
// -----------------------------------------------------------------------------
export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const email = (user.email || '').trim().slice(0, FIELD_LIMITS.EMAIL_MAX);
    const fallbackName = email.includes('@') ? email.split('@')[0] : 'FinPulse User';
    const displayName = clampString(user.displayName || fallbackName, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'FinPulse User';

    const payload: UserProfile = {
      uid: user.uid,
      displayName,
      email,
      currency: 'USD',
      monthlySavingsTarget: 500,
      theme: 'light',
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfilePrefs(
  uid: string,
  updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlySavingsTarget: number;
    theme: ThemeMode;
  }
): Promise<void> {
  const displayName = clampString(updates.displayName, FIELD_LIMITS.DISPLAY_NAME_MAX);
  if (displayName.length < FIELD_LIMITS.DISPLAY_NAME_MIN) {
    throw new Error('Display name cannot be empty.');
  }
  const monthlySavingsTarget = assertNumberRange(
    updates.monthlySavingsTarget,
    0,
    FIELD_LIMITS.AMOUNT_MAX,
    'Monthly savings target'
  );
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      currency: updates.currency,
      monthlySavingsTarget,
      theme: updates.theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Transaction Operations
// -----------------------------------------------------------------------------
export interface TransactionInput {
  type: TransactionType;
  amount: number;
  category: TransactionCategory;
  description: string;
  date: string;
  paymentMethod: PaymentMethod;
}

function validateTransactionInput(input: TransactionInput): TransactionInput {
  const amount = assertPositiveAmount(input.amount, 'Amount');
  const description = clampString(input.description, FIELD_LIMITS.DESCRIPTION_MAX);
  if (description.length < FIELD_LIMITS.DESCRIPTION_MIN) {
    throw new Error('Please enter a short description.');
  }
  if (!PATTERNS.ISO_DATE.test(input.date)) {
    throw new Error('Please select a valid date (YYYY-MM-DD).');
  }
  if (input.type === 'expense' && !(EXPENSE_CATEGORIES as readonly string[]).includes(input.category)) {
    throw new Error('Please choose a valid expense category.');
  }
  if (input.type === 'income' && !(INCOME_CATEGORIES as readonly string[]).includes(input.category)) {
    throw new Error('Please choose a valid income source.');
  }
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.paymentMethod)) {
    throw new Error('Please choose a valid payment method.');
  }
  return {
    type: input.type,
    amount,
    category: input.category,
    description,
    date: input.date,
    paymentMethod: input.paymentMethod,
  };
}

export async function addTransaction(uid: string, input: TransactionInput): Promise<string> {
  const clean = validateTransactionInput(input);
  const path = `users/${uid}/transactions`;
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const clean = validateTransactionInput(input);
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importTransactionsBatch(
  uid: string,
  inputs: TransactionInput[]
): Promise<TransactionRecord[]> {
  if (inputs.length === 0) return [];
  const validated = inputs.map((item) => validateTransactionInput(item));
  const path = `users/${uid}/transactions`;
  const created: TransactionRecord[] = [];
  const CHUNK_SIZE = 100; // Well under Firestore 500-op batch limit

  try {
    for (let i = 0; i < validated.length; i += CHUNK_SIZE) {
      const chunk = validated.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(collection(db, path));
        batch.set(ref, {
          ownerId: uid,
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created.push({
          id: ref.id,
          ownerId: uid,
          ...item,
        });
      }
      await batch.commit();
    }
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserTransactions(uid: string): Promise<TransactionRecord[]> {
  const path = `users/${uid}/transactions`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    const list: TransactionRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TransactionRecord, 'id'>),
    }));
    return list.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -----------------------------------------------------------------------------
// Budget Operations
// -----------------------------------------------------------------------------
export interface BudgetInput {
  month: string;
  category: ExpenseCategory;
  limit: number;
  alertThreshold: number;
}

export async function upsertBudget(uid: string, input: BudgetInput): Promise<string> {
  if (!PATTERNS.YEAR_MONTH.test(input.month)) {
    throw new Error('Please choose a valid month (YYYY-MM).');
  }
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(input.category)) {
    throw new Error('Please choose a valid expense category.');
  }
  const budgetLimit = assertPositiveAmount(input.limit, 'Budget limit');
  const alertThreshold = assertNumberRange(
    input.alertThreshold,
    FIELD_LIMITS.ALERT_THRESHOLD_MIN,
    FIELD_LIMITS.ALERT_THRESHOLD_MAX,
    'Alert threshold'
  );

  const budgetId = generateBudgetDocId(input.month, input.category);
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    const ref = doc(db, 'users', uid, 'budgets', budgetId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        limit: budgetLimit,
        alertThreshold,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        month: input.month,
        category: input.category,
        limit: budgetLimit,
        alertThreshold,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return budgetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserBudgets(uid: string): Promise<BudgetRecord[]> {
  const path = `users/${uid}/budgets`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BudgetRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -----------------------------------------------------------------------------
// Savings Goals Operations
// -----------------------------------------------------------------------------
export interface GoalInput {
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: GoalCategory;
  notes: string;
}

function validateGoalInput(input: GoalInput): GoalInput {
  const title = clampString(input.title, FIELD_LIMITS.GOAL_TITLE_MAX);
  if (title.length < FIELD_LIMITS.GOAL_TITLE_MIN) {
    throw new Error('Please enter a goal title.');
  }
  const targetAmount = assertPositiveAmount(input.targetAmount, 'Target amount');
  const currentAmount = assertNumberRange(
    input.currentAmount,
    0,
    FIELD_LIMITS.AMOUNT_MAX,
    'Current savings'
  );
  if (!PATTERNS.ISO_DATE.test(input.targetDate)) {
    throw new Error('Please select a valid target date.');
  }
  if (!(GOAL_CATEGORIES as readonly string[]).includes(input.category)) {
    throw new Error('Please choose a valid goal category.');
  }
  const notes = clampString(input.notes, FIELD_LIMITS.GOAL_NOTES_MAX);
  return { title, targetAmount, currentAmount, targetDate: input.targetDate, category: input.category, notes };
}

export async function addSavingsGoal(uid: string, input: GoalInput): Promise<string> {
  const clean = validateGoalInput(input);
  const path = `users/${uid}/goals`;
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavingsGoal(uid: string, goalId: string, input: GoalInput): Promise<void> {
  const clean = validateGoalInput(input);
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function contributeToGoal(
  uid: string,
  goalId: string,
  newCurrentAmount: number
): Promise<void> {
  const currentAmount = assertNumberRange(
    newCurrentAmount,
    0,
    FIELD_LIMITS.AMOUNT_MAX,
    'Saved amount'
  );
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      currentAmount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavingsGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserGoals(uid: string): Promise<SavingsGoalRecord[]> {
  const path = `users/${uid}/goals`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SavingsGoalRecord, 'id'>),
      }))
      .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -----------------------------------------------------------------------------
// One-time Guarded Demo Data Seeder (<= 10 docs, user-triggered only)
// -----------------------------------------------------------------------------
export async function seedDemoDataOnce(uid: string, alreadySeeded: boolean): Promise<void> {
  if (alreadySeeded) {
    throw new Error('Sample demo data has already been loaded for this account.');
  }
  const path = `users/${uid}`;
  const currentMonth = getCurrentYearMonth();
  const today = getTodayIso();
  const now = new Date();
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 18);
  const prevMonthIso = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}-18`;
  const nextYearDate = new Date(now.getFullYear() + 1, now.getMonth(), 15);
  const nextYearIso = `${nextYearDate.getFullYear()}-${String(nextYearDate.getMonth() + 1).padStart(2, '0')}-15`;
  const sixMonthsDate = new Date(now.getFullYear(), now.getMonth() + 6, 1);
  const sixMonthsIso = `${sixMonthsDate.getFullYear()}-${String(sixMonthsDate.getMonth() + 1).padStart(2, '0')}-01`;

  try {
    const batch = writeBatch(db);

    // 1. Mark demoSeeded flag on user doc (one-way false -> true)
    batch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });

    // 2. 6 realistic transactions (2 income, 4 expense)
    const sampleTransactions: Array<TransactionInput & { id: string }> = [
      {
        id: 'demo_inc_salary',
        type: 'income',
        amount: 3400,
        category: 'Salary',
        description: 'Monthly net salary deposit',
        date: `${currentMonth}-01`,
        paymentMethod: 'Bank Transfer',
      },
      {
        id: 'demo_inc_freelance',
        type: 'income',
        amount: 650,
        category: 'Freelance',
        description: 'UI design consultation project',
        date: prevMonthIso,
        paymentMethod: 'UPI',
      },
      {
        id: 'demo_exp_bills',
        type: 'expense',
        amount: 820,
        category: 'Bills',
        description: 'Rent, electricity, and fiber internet',
        date: `${currentMonth}-03`,
        paymentMethod: 'Bank Transfer',
      },
      {
        id: 'demo_exp_food',
        type: 'expense',
        amount: 390,
        category: 'Food',
        description: 'Weekly groceries and coffee shops',
        date: today,
        paymentMethod: 'Debit Card',
      },
      {
        id: 'demo_exp_transport',
        type: 'expense',
        amount: 145,
        category: 'Transport',
        description: 'Metro pass and airport cab',
        date: `${currentMonth}-05`,
        paymentMethod: 'UPI',
      },
      {
        id: 'demo_exp_education',
        type: 'expense',
        amount: 180,
        category: 'Education',
        description: 'Personal finance course and textbook',
        date: prevMonthIso,
        paymentMethod: 'Credit Card',
      },
    ];

    for (const tx of sampleTransactions) {
      const { id, ...data } = tx;
      batch.set(doc(db, 'users', uid, 'transactions', id), {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 3. 2 monthly budgets
    const sampleBudgets: BudgetInput[] = [
      { month: currentMonth, category: 'Food', limit: 450, alertThreshold: 80 },
      { month: currentMonth, category: 'Bills', limit: 900, alertThreshold: 85 },
    ];
    for (const b of sampleBudgets) {
      const id = generateBudgetDocId(b.month, b.category);
      batch.set(doc(db, 'users', uid, 'budgets', id), {
        ownerId: uid,
        ...b,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 4. 2 savings goals (total writes inside batch = 11 incl. profile flag, <= 10 created docs)
    const sampleGoals: Array<GoalInput & { id: string }> = [
      {
        id: 'demo_goal_emergency',
        title: 'Emergency Fund',
        targetAmount: 6000,
        currentAmount: 2450,
        targetDate: nextYearIso,
        category: 'Emergency Fund',
        notes: 'Target 3 to 6 months of essential living expenses.',
      },
      {
        id: 'demo_goal_laptop',
        title: 'Study Laptop Upgrade',
        targetAmount: 1400,
        currentAmount: 820,
        targetDate: sixMonthsIso,
        category: 'Education',
        notes: 'Setting aside savings monthly for a reliable engineering laptop.',
      },
    ];
    for (const g of sampleGoals) {
      const { id, ...data } = g;
      batch.set(doc(db, 'users', uid, 'goals', id), {
        ownerId: uid,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
