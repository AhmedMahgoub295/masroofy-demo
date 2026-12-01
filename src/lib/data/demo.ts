import type { AppData, Lang, Transaction } from '../types';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from '../categories';
import { addDays, addMonths, monthEnd, monthKey, monthStart, parseISO, addMonthKey } from '../finance/dates';
import { uid } from '../id';

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function defaultStructure(): Pick<AppData, 'accounts' | 'categories'> {
  return {
    accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a, id: uid() })),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, id: uid() })),
  };
}

/** Optional demo-mode data. Deterministic, relative to `today`, only ever created on explicit request. */
export function buildDemoData(today: string, lang: Lang): AppData {
  const ar = lang === 'ar';
  const s = defaultStructure();
  const cat = (k: string) => s.categories.find((c) => c.key === k)!.id;
  const cash = s.accounts[0].id, bank = s.accounts[1].id;
  s.accounts[0].openingBalance = 3500; s.accounts[1].openingBalance = 42000;
  const r = rng(26);
  const txs: Transaction[] = [];
  const now = new Date().toISOString();
  const push = (type: 'income' | 'expense', amount: number, k: string, date: string, description: string, acc = bank, method: Transaction['method'] = 'bank') => {
    if (date > today) return;
    txs.push({ id: uid(), type, amount: Math.round(amount * 100) / 100, categoryId: cat(k), accountId: acc, date, method, description, createdAt: now });
  };
  const thisMonth = monthKey(today);
  for (let i = 5; i >= 0; i--) {
    const mk = addMonthKey(thisMonth, -i), st = monthStart(mk);
    const day = (n: number) => addDays(st, Math.min(n, parseISO(monthEnd(mk)).d) - 1);
    push('income', 18500, 'salary', day(1), ar ? 'راتب الشهر' : 'Monthly salary');
    if (i % 2 === 0) push('income', 3000 + Math.round(r() * 2500), 'freelance', day(12), ar ? 'مشروع تصميم' : 'Design project');
    push('expense', 4500, 'housing', day(3), ar ? 'إيجار الشقة' : 'Apartment rent');
    push('expense', 650 + Math.round(r() * 200), 'bills', day(6), ar ? 'فاتورة الكهرباء والمياه' : 'Electricity & water');
    push('expense', 320, 'bills', day(8), ar ? 'إنترنت وموبايل' : 'Internet & mobile', cash, 'cash');
    for (const d of [2, 9, 16, 23, 28]) push('expense', 420 + Math.round(r() * 520), 'food', day(d), ar ? ['سوبر ماركت', 'مقاضي الأسبوع', 'خضار وفاكهة'][Math.floor(r() * 3)] : ['Supermarket', 'Weekly groceries', 'Fruit & vegetables'][Math.floor(r() * 3)], cash, 'cash');
    for (const d of [5, 11, 18, 25]) push('expense', 90 + Math.round(r() * 170), 'transport', day(d), ar ? 'مواصلات / بنزين' : 'Fuel & rides', cash, 'cash');
    if (r() > 0.3) push('expense', 350 + Math.round(r() * 900), 'shopping', day(14 + Math.floor(r() * 8)), ar ? 'ملابس' : 'Clothes', bank, 'card');
    if (r() > 0.4) push('expense', 150 + Math.round(r() * 350), 'entertainment', day(19), ar ? 'سينما وعشاء' : 'Cinema & dinner', bank, 'card');
    if (i === 3) push('expense', 1800, 'health', day(10), ar ? 'كشف وتحاليل' : 'Doctor & lab tests');
    if (i === 1) push('expense', 3200, 'education', day(7), ar ? 'دورة تدريبية' : 'Training course');
  }
  // a few entries dated today so the current month is never blank (even on the 1st)
  push('expense', 385, 'food', today, ar ? 'سوبر ماركت' : 'Supermarket', cash, 'cash');
  push('expense', 140, 'transport', today, ar ? 'مواصلات / بنزين' : 'Fuel & rides', cash, 'cash');
  push('expense', 640, 'bills', today, ar ? 'فاتورة الكهرباء' : 'Electricity bill');
  push('expense', 260, 'entertainment', today, ar ? 'سينما وعشاء' : 'Cinema & dinner', bank, 'card');
  const mid = addMonths(today, 0);
  const goals = [
    { id: uid(), name: ar ? 'صندوق الطوارئ' : 'Emergency fund', target: 30000, targetDate: addMonths(mid, 8), icon: 'shield', color: '#16A085', createdAt: now },
    { id: uid(), name: ar ? 'رحلة عمرة' : 'Umrah trip', target: 60000, targetDate: addMonths(mid, 14), icon: 'plane', color: '#3B82F6', createdAt: now },
    { id: uid(), name: ar ? 'لابتوب جديد' : 'New laptop', target: 25000, targetDate: addMonths(mid, -1), icon: 'laptop', color: '#8B5CF6', createdAt: now },
  ];
  const contributions = [
    ...[5, 4, 3, 2, 1, 0].map((i) => ({ id: uid(), goalId: goals[0].id, amount: 2500, date: addMonths(monthStart(addMonthKey(thisMonth, -i)), 0, 20) <= today ? addMonths(monthStart(addMonthKey(thisMonth, -i)), 0, 20) : today, accountId: bank, note: '' })),
    ...[4, 2].map((i) => ({ id: uid(), goalId: goals[1].id, amount: 5000, date: addMonths(monthStart(addMonthKey(thisMonth, -i)), 0, 22), accountId: bank, note: '' })),
    { id: uid(), goalId: goals[2].id, amount: 15000, date: addMonths(mid, -4), accountId: bank, note: '' },
    { id: uid(), goalId: goals[2].id, amount: 10000, date: addMonths(mid, -2), accountId: bank, note: '' },
  ];
  const debts = [
    { id: uid(), direction: 'receivable' as const, party: ar ? 'أحمد سامي' : 'Ahmed Sami', amount: 3000, date: addDays(today, -40), dueDate: addDays(today, 12), notes: ar ? 'سلفة لشراء جهاز' : 'Loan for a device', createdAt: now },
    { id: uid(), direction: 'receivable' as const, party: ar ? 'شركة النور' : 'Al Nour Co.', amount: 7500, date: addDays(today, -70), dueDate: addDays(today, -6), notes: ar ? 'فاتورة مشروع' : 'Project invoice', createdAt: now },
    { id: uid(), direction: 'payable' as const, party: ar ? 'قرض السيارة - البنك' : 'Car loan - Bank', amount: 36000, date: addDays(today, -150), dueDate: addMonths(today, 1), notes: ar ? 'قسط شهري ٣٠٠٠' : 'EGP 3,000 monthly instalment', createdAt: now },
    { id: uid(), direction: 'payable' as const, party: ar ? 'حسن' : 'Hassan', amount: 1500, date: addDays(today, -20), dueDate: addDays(today, 5), notes: '', createdAt: now },
  ];
  const debtPayments = [
    { id: uid(), debtId: debts[0].id, amount: 1000, date: addDays(today, -15), accountId: cash, note: '' },
    { id: uid(), debtId: debts[2].id, amount: 3000, date: addDays(today, -100), accountId: bank, note: '' },
    { id: uid(), debtId: debts[2].id, amount: 3000, date: addDays(today, -70), accountId: bank, note: '' },
    { id: uid(), debtId: debts[2].id, amount: 3000, date: addDays(today, -40), accountId: bank, note: '' },
  ];
  const budgets = [
    { id: uid(), categoryId: null, amount: 14000, alertAt: 80 },
    { id: uid(), categoryId: cat('food'), amount: 3500, alertAt: 80 },
    { id: uid(), categoryId: cat('transport'), amount: 800, alertAt: 80 },
    { id: uid(), categoryId: cat('entertainment'), amount: 500, alertAt: 80 },
  ];
  const recurring = [
    { id: uid(), type: 'expense' as const, amount: 4500, categoryId: cat('housing'), accountId: bank, method: 'bank' as const, description: ar ? 'إيجار الشقة' : 'Apartment rent', frequency: 'monthly' as const, startDate: addMonths(monthStart(thisMonth), -5, 3), nextDate: addMonths(monthStart(thisMonth), parseISO(today).d >= 3 ? 1 : 0, 3), endDate: null, active: true },
    { id: uid(), type: 'income' as const, amount: 18500, categoryId: cat('salary'), accountId: bank, method: 'bank' as const, description: ar ? 'راتب الشهر' : 'Monthly salary', frequency: 'monthly' as const, startDate: addMonths(monthStart(thisMonth), -5, 1), nextDate: addMonths(monthStart(thisMonth), 1, 1), endDate: null, active: true },
  ];
  return { ...s, transactions: txs, budgets, debts, debtPayments, goals, contributions, recurring };
}
