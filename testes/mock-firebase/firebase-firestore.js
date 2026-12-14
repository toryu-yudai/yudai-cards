import { le, muda, espera, erro } from "./estado.js";
// caminhos viram chaves "users/uid/packs/japones"; marcador de data do servidor vira { __ts: ms }
const TS = "__serverTimestamp__";
export function getFirestore() { return { tipo: "mock" }; }
export function doc(db, ...p) { const path = p.join("/"); return { path, id: p[p.length - 1] }; }
export function collection(db, ...p) { return { path: p.join("/") }; }
export function serverTimestamp() { return TS; }
const comoTs = (ms) => ({ seconds: Math.floor(ms / 1000), nanoseconds: 0, toDate: () => new Date(ms) });
function revive(o) { const out = {}; for (const [k, v] of Object.entries(o)) out[k] = v && typeof v === "object" && "__ts" in v ? comoTs(v.__ts) : v; return out; }
function serializa(o) { const out = {}; for (const [k, v] of Object.entries(o)) { if (v === TS) out[k] = { __ts: Date.now() }; else if (v && typeof v === "object" && typeof v.toDate === "function") out[k] = { __ts: v.toDate().getTime() }; else out[k] = v; } return out; }
const snap = (path, d) => ({ id: path.split("/").pop(), ref: { path, id: path.split("/").pop() }, exists: () => !!d, data: () => (d ? revive(d) : undefined) });
function offline() { if (window.__mockOffline) throw erro("unavailable"); }
// regra simulada: só o dono acessa users/{uid}/...
function confere(path) { const uid = le().atual; if (!uid || path.split("/")[1] !== uid) throw erro("permission-denied"); }
export async function getDoc(ref) { await espera(); offline(); confere(ref.path); return snap(ref.path, le().db[ref.path]); }
export async function setDoc(ref, dados, op) {
  await espera(); offline(); confere(ref.path);
  muda((s) => { const novo = serializa(dados); s.db[ref.path] = op && op.merge ? { ...(s.db[ref.path] || {}), ...novo } : novo; s.log.push("set:" + ref.path); });
}
export async function deleteDoc(ref) { await espera(); offline(); confere(ref.path); muda((s) => { delete s.db[ref.path]; s.log.push("del:" + ref.path); }); }
export async function getDocs(col) {
  await espera(); offline(); confere(col.path);
  const db = le().db, pre = col.path + "/";
  const docs = Object.keys(db).filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes("/")).map((k) => snap(k, db[k]));
  return { docs, size: docs.length, forEach: (f) => docs.forEach(f) };
}
