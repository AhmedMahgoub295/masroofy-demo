export type Lang = 'ar' | 'en';
export type Theme = 'light' | 'dark' | 'system';
export type Plan = 'free' | 'premium';
export type TxType = 'income' | 'expense' | 'transfer';
export type PayMethod = 'cash' | 'card' | 'bank' | 'wallet';
export type AccountType = 'cash' | 'bank' | 'card' | 'wallet';
export type Frequency = 'weekly' | 'monthly' | 'yearly';
/** ISO calendar date, YYYY-MM-DD. Money values are plain numbers with 2 decimals. */
export type ISODate = string;

export interface Profile {
  id: string; name: string; email: string;
  currency: string; language: Lang; theme: Theme; plan: Plan;
  weekStart: number; // 0 = Sunday … 6 = Saturday
  demo?: boolean;
}
export interface Account { id: string; key?: string; name?: string; type: AccountType; openingBalance: number }
export interface Category { id: string; key?: string; name?: string; kind: 'income' | 'expense'; icon: string; color: string }
export interface Transaction {
  id: string; type: TxType; amount: number; categoryId: string | null; accountId: string; toAccountId?: string | null;
  date: ISODate; method: PayMethod; description: string; notes?: string; receipt?: string | null;
  recurringId?: string | null; createdAt: string;
}
/** Monthly budget that repeats every month. categoryId null = overall budget. */
export interface Budget { id: string; categoryId: string | null; amount: number; alertAt: number }
export interface Debt {
  id: string; direction: 'receivable' | 'payable'; party: string; amount: number;
  date: ISODate; dueDate: ISODate | null; notes: string; createdAt: string;
}
export interface DebtPayment { id: string; debtId: string; amount: number; date: ISODate; accountId: string | null; note: string }
export interface Goal { id: string; name: string; target: number; targetDate: ISODate | null; icon: string; color: string; createdAt: string }
export interface Contribution { id: string; goalId: string; amount: number; date: ISODate; accountId: string | null; note: string }
export interface Recurring {
  id: string; type: 'income' | 'expense'; amount: number; categoryId: string | null; accountId: string; method: PayMethod;
  description: string; frequency: Frequency; startDate: ISODate; nextDate: ISODate; endDate?: ISODate | null; active: boolean;
}

export interface AppData {
  accounts: Account[]; categories: Category[]; transactions: Transaction[]; budgets: Budget[];
  debts: Debt[]; debtPayments: DebtPayment[]; goals: Goal[]; contributions: Contribution[]; recurring: Recurring[];
}
export type TableKey = keyof AppData;
export const emptyData = (): AppData => ({
  accounts: [], categories: [], transactions: [], budgets: [], debts: [], debtPayments: [], goals: [], contributions: [], recurring: [],
});

export type PeriodKind = 'today' | 'week' | 'month' | 'year' | 'custom';
export interface DateRange { from: ISODate; to: ISODate }
