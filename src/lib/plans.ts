import type { Plan } from './types';

export interface Entitlements {
  txPerMonth: number; // Infinity = unlimited
  overallBudgetOnly: boolean; maxDebts: number;
  goals: boolean; recurring: boolean; advancedAnalytics: boolean; pdfExport: boolean; cloudBackup: boolean;
}
export const PLANS: Record<Plan, Entitlements> = {
  free: { txPerMonth: 50, overallBudgetOnly: true, maxDebts: 5, goals: false, recurring: false, advancedAnalytics: false, pdfExport: false, cloudBackup: false },
  premium: { txPerMonth: Infinity, overallBudgetOnly: false, maxDebts: Infinity, goals: true, recurring: true, advancedAnalytics: true, pdfExport: true, cloudBackup: true },
};
export const entitlements = (plan: Plan) => PLANS[plan];
export type Feature = 'goals' | 'recurring' | 'advancedAnalytics' | 'pdfExport' | 'cloudBackup';
export const hasFeature = (plan: Plan, f: Feature) => PLANS[plan][f];
export function canAddTransaction(plan: Plan, countThisMonth: number) { return countThisMonth < PLANS[plan].txPerMonth; }
export function canAddBudget(plan: Plan, existing: { categoryId: string | null }[], categoryId: string | null) {
  if (existing.some((b) => b.categoryId === categoryId)) return false; // one budget per scope
  return !(PLANS[plan].overallBudgetOnly && categoryId !== null);
}
export function canAddDebt(plan: Plan, openDebts: number) { return openDebts < PLANS[plan].maxDebts; }
