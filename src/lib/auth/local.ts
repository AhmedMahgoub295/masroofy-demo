import { LS, readJSON, writeJSON } from '../data/local';
import { uid } from '../id';

export interface LocalUser { id: string; email: string; name: string; salt: string; hash: string; createdAt: string }
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** PBKDF2 when WebCrypto is available (https / localhost); a simple fallback otherwise. Local mode only, never a substitute for Supabase Auth. */
export async function hashPassword(pw: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 120000 }, key, 256);
    return hex(bits);
  }
  let h = 5381; const s = salt + pw;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `fallback-${h >>> 0}`;
}
export const getUsers = () => readJSON<LocalUser[]>(LS.users, []);
export const normEmail = (e: string) => e.trim().toLowerCase();

export async function createUser(name: string, email: string, pw: string): Promise<LocalUser> {
  const users = getUsers();
  if (users.some((u) => u.email === normEmail(email))) throw new Error('exists');
  const salt = uid();
  const u: LocalUser = { id: uid(), email: normEmail(email), name: name.trim(), salt, hash: await hashPassword(pw, salt), createdAt: new Date().toISOString() };
  writeJSON(LS.users, [...users, u]);
  return u;
}
export async function verifyUser(email: string, pw: string): Promise<LocalUser> {
  const u = getUsers().find((x) => x.email === normEmail(email));
  if (!u || (await hashPassword(pw, u.salt)) !== u.hash) throw new Error('invalid');
  return u;
}
export async function setUserPassword(email: string, pw: string) {
  const users = getUsers(); const i = users.findIndex((x) => x.email === normEmail(email));
  if (i < 0) throw new Error('notFound');
  users[i] = { ...users[i], hash: await hashPassword(pw, users[i].salt) };
  writeJSON(LS.users, users);
}
export const userExists = (email: string) => getUsers().some((u) => u.email === normEmail(email));
