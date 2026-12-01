import { emptyData, type AppData, type Profile, type TableKey } from '../types';
import type { Repository } from './repository';

export const LS = { users: 'masroofy:v1:users', session: 'masroofy:v1:session', data: (id: string) => `masroofy:v1:data:${id}`, profile: (id: string) => `masroofy:v1:profile:${id}` };

export const readJSON = <T,>(k: string, fallback: T): T => {
  try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; }
};
export function writeJSON(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); }
  catch (e) {
    if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) throw new Error('storage-full');
    throw e;
  }
}

/** Browser-storage repository. Data is namespaced per user id. NOT a security boundary; see README. */
export class LocalRepository implements Repository {
  constructor(private userId: string) {}
  private key = () => LS.data(this.userId);
  private read(): AppData { return { ...emptyData(), ...readJSON<Partial<AppData>>(this.key(), {}) }; }
  async load() { return this.read(); }
  async upsert<K extends TableKey>(table: K, rows: AppData[K]) {
    const d = this.read() as Record<TableKey, { id: string }[]>;
    const list = d[table];
    for (const r of rows as { id: string }[]) { const i = list.findIndex((x) => x.id === r.id); if (i >= 0) list[i] = r; else list.push(r); }
    writeJSON(this.key(), d);
  }
  async remove(table: TableKey, ids: string[]) {
    const d = this.read() as Record<TableKey, { id: string }[]>;
    d[table] = d[table].filter((x) => !ids.includes(x.id));
    writeJSON(this.key(), d);
  }
  async replaceAll(data: AppData) { writeJSON(this.key(), data); }
  async saveProfile(p: Profile) { writeJSON(LS.profile(this.userId), p); }
}
