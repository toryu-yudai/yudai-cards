import { le, muda, espera, erro } from "./estado.js";
const ouvintes = new Set();
let auth;
function usuarioObj(u) {
  if (!u) return null;
  return { uid: u.uid, email: u.email, providerData: [{ providerId: u.provedor }], metadata: { creationTime: u.criado, lastSignInTime: u.ultimo } };
}
function avisa() { auth.currentUser = usuarioObj(le().usuarios[le().atual]); for (const f of ouvintes) f(auth.currentUser); }
function entra(u) { muda((s) => { s.usuarios[u.uid] = { ...u, ultimo: new Date().toUTCString() }; s.atual = u.uid; s.log.push("login:" + u.uid); }); avisa(); return { user: auth.currentUser }; }
export function getAuth() { auth = { languageCode: null, currentUser: usuarioObj(le().usuarios[le().atual]) }; return auth; }
export function onAuthStateChanged(a, f) { ouvintes.add(f); setTimeout(() => f(auth.currentUser), 20); return () => ouvintes.delete(f); }
export class GoogleAuthProvider { setCustomParameters(p) { this.p = p; } }
export const EmailAuthProvider = { credential: (email, senha) => ({ email, senha }) };
export async function signInWithPopup(a, prov) {
  await espera();
  const email = window.__mockGoogleEmail || "google@teste.com";
  const uid = "g-" + email; const s = le();
  return entra(s.usuarios[uid] || { uid, email, provedor: "google.com", criado: new Date().toUTCString() });
}
export async function signInWithRedirect() { throw erro("auth/operation-not-supported-in-this-environment"); }
export async function getRedirectResult() { return null; }
export async function signInWithEmailAndPassword(a, email, senha) {
  await espera(); const u = le().usuarios["e-" + email];
  if (!u || u.senha !== senha) throw erro("auth/invalid-credential");
  return entra(u);
}
export async function createUserWithEmailAndPassword(a, email, senha) {
  await espera(); if (le().usuarios["e-" + email]) throw erro("auth/email-already-in-use");
  if (senha.length < 6) throw erro("auth/weak-password");
  return entra({ uid: "e-" + email, email, senha, provedor: "password", criado: new Date().toUTCString() });
}
export async function sendPasswordResetEmail(a, email) { await espera(); muda((s) => s.log.push("reset:" + email)); }
export async function signOut() { await espera(); muda((s) => { s.atual = null; s.log.push("logout"); }); avisa(); }
export async function deleteUser(u) {
  await espera(); const s = le();
  if (window.__mockExigeLoginRecente && !window.__mockReautenticado) throw erro("auth/requires-recent-login");
  muda((s) => { delete s.usuarios[u.uid]; s.atual = null; s.log.push("deleteUser:" + u.uid); }); avisa();
}
export async function reauthenticateWithPopup(u) { await espera(); window.__mockReautenticado = true; muda((s) => s.log.push("reauth-google:" + u.uid)); return { user: u }; }
export async function reauthenticateWithCredential(u, cred) {
  await espera(); const x = le().usuarios[u.uid];
  if (!x || x.senha !== cred.senha) throw erro("auth/invalid-credential");
  window.__mockReautenticado = true; muda((s) => s.log.push("reauth-senha:" + u.uid)); return { user: u };
}
