// Estado do Firebase de mentira, guardado no localStorage para sobreviver a recarregar a página.
const CH = "mockfb";
export function le() { try { return JSON.parse(localStorage.getItem(CH)) || novo(); } catch { return novo(); } }
function novo() { return { usuarios: {}, atual: null, db: {}, log: [] }; }
export function grava(s) { localStorage.setItem(CH, JSON.stringify(s)); }
export function muda(f) { const s = le(); const r = f(s); grava(s); return r; }
export const espera = (ms = 30) => new Promise((r) => setTimeout(r, ms));
export function erro(code) { const e = new Error(code); e.code = code; return e; }
