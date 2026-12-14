// Conta opcional e sincronização na nuvem (Firebase Auth + Firestore, SDK modular pelo CDN gstatic).
// Sem configuração em nuvem-config.js, nada daqui carrega e o app segue só com o localStorage.
//
// Dados no Firestore (regras em firestore.rules):
//   users/{uid}                perfil: createdAt, policyVersion, acceptedAt, ageGroup ("adulto" | "menor")
//                              e, só para menores: guardianName, guardianConsent (true), guardianConsentAt
//   users/{uid}/packs/{packId} progresso: versao, dados (o progresso em JSON), atualizado, app, alteradoEm
import { FIREBASE_CONFIG } from "./nuvem-config.js";
import { mesclaProgresso, igual } from "./mescla.js";

export const SDK = "https://www.gstatic.com/firebasejs/12.19.0/";
export const POLITICA = { versao: "1.0", data: "13/12/2026" };
const ESPERA_GRAVAR = 2000;  // junta várias respostas seguidas numa gravação só
const LIMITE_REDE = 15000;   // sem resposta nesse tempo, considera sem internet
const major = (v) => parseInt(String(v || "0").split(".")[0], 10) || 0;
const flagAtiva = (uid) => "yc:nuvem:ativa:" + uid;

export function configurada(cfg = FIREBASE_CONFIG) {
  return !!(cfg && typeof cfg === "object" && cfg.apiKey && cfg.projectId && cfg.authDomain && !/COLE|SEU_|\.\.\./.test(cfg.apiKey));
}

const comPrazo = (pr) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("Sem resposta do servidor."), { code: "yc/sem-rede" })), LIMITE_REDE))]);
const semRede = (e) => navigator.onLine === false || /offline|unavailable|network|sem-rede|deadline/i.test(String((e && (e.code || e.message)) || ""));

// Datas do Firestore (Timestamp) viram texto ISO no arquivo "Baixar meus dados".
function simples(x) {
  if (x && typeof x.toDate === "function") return x.toDate().toISOString();
  if (Array.isArray(x)) return x.map(simples);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, simples(v)]));
  return x;
}

export function criaNuvem() {
  const ouvintes = new Set();
  let A, F, auth, db, S = null, pendente = false, timer = null, rodando = false, deNovo = false, desliga = [];
  const N = {
    ativa: configurada(),   // existe configuração?
    fase: configurada() ? "carregando" : "desligada", // desligada | carregando | indisponivel | sem-conta | ativar | reaceitar | ativa
    usuario: null,          // { uid, email, provedor }
    perfil: null,
    sync: { estado: "parado", em: 0, msg: "" }, // parado | pendente | sincronizando | ok | offline | erro
    politica: POLITICA,
    ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
  };
  const avisa = (tipo) => { for (const f of ouvintes) { try { f(tipo, N); } catch (e) { console.warn(e); } } };
  const fase = (f) => { N.fase = f; avisa("fase"); };
  const estadoSync = (estado, msg = "") => { N.sync = { estado, em: estado === "ok" ? Date.now() : N.sync.em, msg }; avisa("sync"); };

  // ---------- sincronização ----------
  function agenda() {
    if (N.fase !== "ativa") return;
    pendente = true; clearTimeout(timer); timer = setTimeout(sincroniza, ESPERA_GRAVAR);
    if (!rodando) estadoSync("pendente");
  }
  // Lê a nuvem, junta com este aparelho (core/mescla.js) e grava o resultado nos dois lugares.
  async function sincroniza() {
    if (N.fase !== "ativa" || !S) return;
    if (rodando) { deNovo = true; return; }
    rodando = true; clearTimeout(timer); estadoSync("sincronizando");
    try {
      const ref = F.doc(db, "users", N.usuario.uid, "packs", S.packId);
      const snap = await comPrazo(F.getDoc(ref));
      let remoto = null;
      if (snap.exists()) { try { remoto = JSON.parse(snap.data().dados || "null"); } catch { remoto = null; } }
      const local = S.dados;
      const junto = mesclaProgresso(local, remoto);
      if (!igual(junto, local)) { S.substitui(junto); avisa("progresso"); }
      if (!remoto || !igual(junto, remoto)) {
        const dados = JSON.stringify(junto);
        if (dados.length > 900000) throw Object.assign(new Error("Progresso grande demais para a nuvem."), { code: "yc/grande" });
        await comPrazo(F.setDoc(ref, { versao: 1, dados, atualizado: junto.atualizado || Date.now(), app: "v3", alteradoEm: F.serverTimestamp() }));
      }
      pendente = false; estadoSync("ok");
    } catch (e) {
      console.warn("sincronização:", e);
      estadoSync(semRede(e) ? "offline" : "erro", e && e.message);
    } finally {
      rodando = false;
      if (deNovo) { deNovo = false; sincroniza(); }
    }
  }
  function ligaSync() {
    paraSync();
    const aoVoltar = () => sincroniza();
    const aoEsconder = () => { if (document.visibilityState === "hidden") { if (pendente) sincroniza(); } else sincroniza(); };
    window.addEventListener("online", aoVoltar);
    document.addEventListener("visibilitychange", aoEsconder);
    desliga = [S.aoSalvar(agenda), () => window.removeEventListener("online", aoVoltar), () => document.removeEventListener("visibilitychange", aoEsconder)];
    sincroniza(); // puxa ao abrir o app e ao entrar
  }
  function paraSync() { clearTimeout(timer); desliga.forEach((f) => f()); desliga = []; pendente = false; estadoSync("parado"); }

  // ---------- conta ----------
  async function carregaPerfil(u) {
    N.usuario = { uid: u.uid, email: u.email || "", provedor: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || "password" };
    N.perfil = null; fase("carregando");
    try {
      const snap = await comPrazo(F.getDoc(F.doc(db, "users", u.uid)));
      if (!snap.exists()) { localStorage.removeItem(flagAtiva(u.uid)); return fase("ativar"); }
      N.perfil = snap.data();
      localStorage.setItem(flagAtiva(u.uid), "1");
      if (major(N.perfil.policyVersion) < major(POLITICA.versao)) return fase("reaceitar");
      fase("ativa"); ligaSync();
    } catch (e) {
      // sem internet: se esta conta já foi ativada neste aparelho, segue e sincroniza quando a rede voltar
      if (localStorage.getItem(flagAtiva(u.uid))) { fase("ativa"); ligaSync(); }
      else { fase("ativar"); }
    }
  }

  N.iniciar = async (store) => {
    S = store;
    if (!N.ativa) return N;
    try {
      const [app, au, fs] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")]);
      A = au; F = fs;
      const fb = app.initializeApp(FIREBASE_CONFIG);
      auth = A.getAuth(fb); auth.languageCode = "pt-BR";
      db = F.getFirestore(fb);
    } catch (e) {
      console.warn("nuvem indisponível:", e); fase("indisponivel"); return N;
    }
    A.getRedirectResult(auth).catch((e) => { N.erroRedirect = e; avisa("erro"); });
    A.onAuthStateChanged(auth, (u) => {
      if (u) carregaPerfil(u);
      else { paraSync(); N.usuario = null; N.perfil = null; fase("sem-conta"); }
    });
    return N;
  };

  N.entrarGoogle = async () => {
    const prov = new A.GoogleAuthProvider(); prov.setCustomParameters({ prompt: "select_account" });
    try { await A.signInWithPopup(auth, prov); }
    catch (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) return A.signInWithRedirect(auth, prov);
      throw e;
    }
  };
  N.entrarEmail = (email, senha) => A.signInWithEmailAndPassword(auth, email, senha);
  N.criarContaEmail = (email, senha) => A.createUserWithEmailAndPassword(auth, email, senha);
  N.redefinirSenha = (email) => A.sendPasswordResetEmail(auth, email);

  // Ativa a conta depois da idade + aceite da política (e, para menores, da autorização do responsável).
  N.ativar = async ({ maior, nomeResponsavel, autorizado }) => {
    const agora = F.serverTimestamp();
    const perfil = { createdAt: agora, policyVersion: POLITICA.versao, acceptedAt: agora, ageGroup: maior ? "adulto" : "menor" };
    if (!maior) {
      const nome = String(nomeResponsavel || "").trim().slice(0, 80);
      if (!autorizado || !nome) throw new Error("Falta a autorização do responsável.");
      Object.assign(perfil, { guardianName: nome, guardianConsent: true, guardianConsentAt: agora });
    }
    await comPrazo(F.setDoc(F.doc(db, "users", N.usuario.uid), perfil));
    N.perfil = perfil; localStorage.setItem(flagAtiva(N.usuario.uid), "1");
    fase("ativa"); ligaSync();
  };
  N.reaceitar = async () => {
    await comPrazo(F.setDoc(F.doc(db, "users", N.usuario.uid), { policyVersion: POLITICA.versao, acceptedAt: F.serverTimestamp() }, { merge: true }));
    N.perfil = { ...N.perfil, policyVersion: POLITICA.versao };
    fase("ativa"); ligaSync();
  };
  // Desistiu antes de ativar (ou sem autorização do responsável): a conta recém-criada não fica guardada.
  N.desistir = async () => {
    const u = auth.currentUser;
    if (u && N.fase !== "ativa") { try { await A.deleteUser(u); } catch (e) { console.warn(e); } }
    try { await A.signOut(auth); } catch {}
  };
  // Sair: grava o que faltar e desconecta. O progresso continua neste aparelho.
  N.sair = async () => {
    if (pendente) { try { await sincroniza(); } catch {} }
    paraSync(); await A.signOut(auth);
  };
  N.sincronizarAgora = () => sincroniza();

  N.baixarDados = async () => {
    const u = auth.currentUser, uid = u.uid;
    const perfil = await comPrazo(F.getDoc(F.doc(db, "users", uid)));
    const lista = await comPrazo(F.getDocs(F.collection(db, "users", uid, "packs")));
    const packs = {};
    lista.forEach((d) => { const x = d.data(); let prog = null; try { prog = JSON.parse(x.dados || "null"); } catch {} packs[d.id] = { ...simples({ ...x, dados: undefined }), progresso: prog }; delete packs[d.id].dados; });
    return {
      app: "yudai-cards", tipo: "meus-dados-na-nuvem", exportadoEm: new Date().toISOString(),
      conta: { uid, email: u.email || "", provedor: N.usuario.provedor, criadaEm: u.metadata && u.metadata.creationTime, ultimoAcesso: u.metadata && u.metadata.lastSignInTime },
      perfil: perfil.exists() ? simples(perfil.data()) : null,
      packs,
    };
  };

  // Confirma quem é antes de excluir (o Firebase exige um login recente para apagar a conta).
  async function reautentica(senha) {
    const u = auth.currentUser;
    if (N.usuario.provedor === "google.com") return A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
    if (!senha) throw Object.assign(new Error("Digite sua senha para confirmar."), { code: "yc/precisa-senha" });
    return A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, senha));
  }
  // Exclui tudo da nuvem (progresso de todos os packs + perfil) e a conta de login. O progresso deste aparelho fica.
  N.excluirConta = async (senha) => {
    const u = auth.currentUser, uid = u.uid;
    const ultimo = Date.parse((u.metadata && u.metadata.lastSignInTime) || "") || 0;
    if (Date.now() - ultimo > 4 * 60 * 1000 || senha) await reautentica(senha);
    paraSync();
    const lista = await comPrazo(F.getDocs(F.collection(db, "users", uid, "packs")));
    const refs = []; lista.forEach((d) => refs.push(d.ref));
    await comPrazo(Promise.all(refs.map((r) => F.deleteDoc(r))));
    await comPrazo(F.deleteDoc(F.doc(db, "users", uid)));
    try { await A.deleteUser(u); }
    catch (e) {
      if (e && e.code === "auth/requires-recent-login") { await reautentica(senha); await A.deleteUser(u); }
      else throw e;
    }
    localStorage.removeItem(flagAtiva(uid));
  };
  return N;
}

// Mensagens de erro do Firebase em português.
export function mensagemErro(e) {
  const c = (e && e.code) || "";
  const m = {
    "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/wrong-password": "E-mail ou senha incorretos.", "auth/user-not-found": "E-mail ou senha incorretos.",
    "auth/invalid-email": "Esse e-mail não parece válido.", "auth/missing-email": "Digite seu e-mail.", "auth/missing-password": "Digite sua senha.",
    "auth/email-already-in-use": "Já existe uma conta com esse e-mail. Toque em Entrar.", "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
    "auth/too-many-requests": "Muitas tentativas. Espere um pouquinho e tente de novo.", "auth/network-request-failed": "Sem internet agora. Tente de novo quando a conexão voltar.",
    "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "", "auth/user-cancelled": "",
    "auth/unauthorized-domain": "Este endereço ainda não foi autorizado no Firebase.", "auth/operation-not-allowed": "Esse jeito de entrar ainda não foi ligado no Firebase.",
    "auth/account-exists-with-different-credential": "Esse e-mail já usa outro jeito de entrar. Tente com e-mail e senha ou com o Google.",
    "auth/requires-recent-login": "Por segurança, entre de novo e tente outra vez.", "auth/user-mismatch": "Essa não é a conta que está conectada.",
    "yc/precisa-senha": "Digite sua senha para confirmar.", "yc/sem-rede": "Sem resposta do servidor. Confira a internet e tente de novo.",
    "permission-denied": "O servidor recusou a gravação. Tente de novo.",
  };
  if (c in m) return m[c];
  return "Algo deu errado. Tente de novo." + (c ? " (" + c + ")" : "");
}
