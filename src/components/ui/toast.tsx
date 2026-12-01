'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

interface T { id: number; msg: string; kind: 'success' | 'error'; action?: { label: string; run: () => void } }
const Ctx = createContext<(msg: string, kind?: T['kind'], action?: T['action']) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((msg: string, kind: T['kind'] = 'success', action?: T['action']) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, msg, kind, action }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), action ? 6000 : 3600);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="pointer-events-auto flex max-w-sm animate-rise items-center gap-3 rounded-2xl bg-navy px-4 py-3 text-sm text-white shadow-lift">
            {i.kind === 'success' ? <CheckCircle2 className="size-5 shrink-0 text-emerald" /> : <AlertCircle className="size-5 shrink-0 text-red-400" />}
            <span className="flex-1">{i.msg}</span>
            {i.action && <button className="font-semibold text-emerald hover:underline" onClick={() => { i.action!.run(); setItems((x) => x.filter((y) => y.id !== i.id)); }}>{i.action.label}</button>}
            <button aria-label="close" onClick={() => setItems((x) => x.filter((y) => y.id !== i.id))} className="text-white/50 hover:text-white"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
