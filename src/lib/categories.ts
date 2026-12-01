import type { Account, Category } from './types';

export const ICONS = ['utensils', 'car', 'home', 'zap', 'heart-pulse', 'shopping-bag', 'graduation-cap', 'clapperboard', 'briefcase', 'laptop', 'store', 'circle-dollar-sign', 'plane', 'gift', 'baby', 'dumbbell', 'smartphone', 'coffee', 'paw-print', 'wrench', 'piggy-bank', 'shield', 'target', 'landmark'] as const;
export const PALETTE = ['#16A085', '#14243A', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#0EA5E9', '#84CC16', '#F97316', '#64748B', '#14B8A6'];

export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { key: 'food', kind: 'expense', icon: 'utensils', color: '#F59E0B' },
  { key: 'transport', kind: 'expense', icon: 'car', color: '#3B82F6' },
  { key: 'housing', kind: 'expense', icon: 'home', color: '#14243A' },
  { key: 'bills', kind: 'expense', icon: 'zap', color: '#0EA5E9' },
  { key: 'health', kind: 'expense', icon: 'heart-pulse', color: '#EF4444' },
  { key: 'shopping', kind: 'expense', icon: 'shopping-bag', color: '#EC4899' },
  { key: 'education', kind: 'expense', icon: 'graduation-cap', color: '#8B5CF6' },
  { key: 'entertainment', kind: 'expense', icon: 'clapperboard', color: '#F97316' },
  { key: 'other_expense', kind: 'expense', icon: 'circle-dollar-sign', color: '#64748B' },
  { key: 'salary', kind: 'income', icon: 'briefcase', color: '#16A085' },
  { key: 'freelance', kind: 'income', icon: 'laptop', color: '#14B8A6' },
  { key: 'business', kind: 'income', icon: 'store', color: '#84CC16' },
  { key: 'other_income', kind: 'income', icon: 'circle-dollar-sign', color: '#64748B' },
];
export const DEFAULT_ACCOUNTS: Omit<Account, 'id'>[] = [
  { key: 'cash', type: 'cash', openingBalance: 0 },
  { key: 'bank', type: 'bank', openingBalance: 0 },
];
