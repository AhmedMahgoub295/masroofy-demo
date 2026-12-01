import {
  Utensils, Car, Home, Zap, HeartPulse, ShoppingBag, GraduationCap, Clapperboard, Briefcase, Laptop, Store, CircleDollarSign,
  Plane, Gift, Baby, Dumbbell, Smartphone, Coffee, PawPrint, Wrench, PiggyBank, Shield, Target, Landmark, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  utensils: Utensils, car: Car, home: Home, zap: Zap, 'heart-pulse': HeartPulse, 'shopping-bag': ShoppingBag, 'graduation-cap': GraduationCap,
  clapperboard: Clapperboard, briefcase: Briefcase, laptop: Laptop, store: Store, 'circle-dollar-sign': CircleDollarSign, plane: Plane, gift: Gift,
  baby: Baby, dumbbell: Dumbbell, smartphone: Smartphone, coffee: Coffee, 'paw-print': PawPrint, wrench: Wrench, 'piggy-bank': PiggyBank,
  shield: Shield, target: Target, landmark: Landmark,
};
export function NamedIcon({ name, className }: { name: string; className?: string }) {
  const I = MAP[name] ?? CircleDollarSign;
  return <I className={className} strokeWidth={1.8} />;
}
export function IconBubble({ name, color, size = 'md' }: { name: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'sm' ? 'size-8 rounded-lg' : size === 'lg' ? 'size-12 rounded-2xl' : 'size-10 rounded-xl';
  const i = size === 'sm' ? 'size-4' : size === 'lg' ? 'size-6' : 'size-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${s}`} style={{ background: `${color}1f`, color }}>
      <NamedIcon name={name} className={i} />
    </span>
  );
}
