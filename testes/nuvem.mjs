// Teste da conta e da sincronização com um Firebase de mentira (testes/mock-firebase), no tamanho de celular.
// Uso: node testes/nuvem.mjs <url-base> [pasta-prints]
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const BASE = (process.argv[2] || "http://localhost:8080").replace(/\/$/, "");
const TELAS = process.argv[3] || "testes/telas/login"; fs.mkdirSync(TELAS, { recursive: true });
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const MOCK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "mock-firebase");
const res = []; const ok = (nome, cond, det = "") => { res.push(cond); console.log(cond ? "✅" : "❌", nome, det); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CONFIG = 'export const FIREBASE_CONFIG = { apiKey: "teste-123", authDomain: "yudai-cards.firebaseapp.com", projectId: "yudai-cards", appId: "1:1:web:1" };';

const nav = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
const ctx = await nav.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, acceptDownloads: true, serviceWorkers: "block" });
await ctx.route("https://www.gstatic.com/firebasejs/**", (r) => {
  const nome = path.basename(new URL(r.request().url()).pathname);
  const arq = path.join(MOCK, nome);
  if (!fs.existsSync(arq)) return r.fulfill({ status: 404, body: "" });
  r.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(arq, "utf8"), headers: { "access-control-allow-origin": "*" } });
});
await ctx.route("**/js/core/nuvem-config.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: CONFIG }));
const p = await ctx.newPage(); const erros = []; p.on("pageerror", (e) => erros.push(e.message));
const shot = (n) => p.screenshot({ path: path.join(TELAS, n) });
const mock = () => p.evaluate(() => JSON.parse(localStorage.getItem("mockfb") || "{}"));
const prog = () => p.evaluate(() => window.YC.S.dados);
const home = async () => { await p.goto(BASE + "/"); await p.waitForSelector(".modos"); await sleep(300); };

await p.goto(BASE + "/"); await p.evaluate(() => localStorage.clear());
// progresso local antes de entrar (card A decorado) + progresso já na nuvem da conta (card B), para testar a junção
const uid = "e-ana@teste.com";
await p.evaluate((uid) => {
  const agora = Date.now();
  localStorage.setItem("yc:japones:progresso", JSON.stringify({ versao: 1, cards: { A1: { e: 2, eAntes: 2, m: true, mEm: agora, r: 0, v: 3, t: agora } }, kanji: {}, conversa: {}, extras: [], grupos: null, atualizado: agora }));
  localStorage.setItem("mockfb", JSON.stringify({ usuarios: {}, atual: null, log: [], db: { ["users/" + uid + "/packs/japones"]: { versao: 1, atualizado: agora - 5000, dados: JSON.stringify({ versao: 1, cards: { B2: { e: 0, eAntes: 0, m: true, mEm: agora - 5000, r: 1, v: 2, t: agora - 5000 }, A1: { e: 5, eAntes: 0, m: false, r: 0, v: 5, t: agora - 9000 } }, kanji: { "日": { e: 0, m: true, v: 1, t: agora - 5000 } }, conversa: {}, extras: [], grupos: null, atualizado: agora - 5000 }) } } }));
}, uid);
await home();
ok("tela inicial: botão Entrar", await p.isVisible("#btEntrar"));
ok("tela inicial: link da Política de Privacidade", await p.isVisible("#linkPrivacidade"));
await p.locator("#btEntrar").scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, 0));
await shot("01-home-entrar.png");
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(150); await shot("01b-home-rodape-politica.png");

// ---- Entrar → criar conta (menor de 18)
await p.click("#btEntrar"); await p.waitForSelector("#btGoogle");
ok("tela de login: Google, e-mail, esqueci a senha e link da política", await p.isVisible("#btGoogle") && await p.isVisible("#email") && await p.isVisible("#btEsqueci") && (await p.locator('a[href="privacidade.html"]').count()) > 0);
await shot("02-login.png");
await p.fill("#email", "ana@teste.com"); await p.click("#btEsqueci"); await sleep(200);
ok("Esqueci minha senha envia o link", (await mock()).log.includes("reset:ana@teste.com") && /enviamos um link/.test(await p.locator("#msgEntrar").innerText()));
await p.fill("#senha", "123"); await p.click("#btCriar"); await sleep(100);
ok("senha curta: aviso em português", /6 caracteres/.test(await p.locator("#msgEntrar").innerText()));
await p.fill("#senha", "segredo1"); await p.click("#btCriar");
await p.waitForSelector("#btMenor", { timeout: 8000 });
ok("depois de criar a conta: pergunta da idade", (await p.locator(".pergunta").innerText()).includes("18 anos ou mais"));
await shot("03-idade.png");
ok("conta ainda não ativada: nada gravado na nuvem", !(await mock()).db["users/" + uid]);

await p.click("#btMenor"); await p.waitForSelector("#ckResp");
const bt = p.locator("#btAtivarConta");
ok("menor: botão bloqueado sem nada marcado", await bt.isDisabled());
await shot("04-menor-consentimento.png");
await p.check("#ckResp"); await p.check("#ckPol");
ok("menor: bloqueado sem o nome do responsável", await bt.isDisabled());
await p.fill("#nomeResp", "Ana"); await p.uncheck("#ckResp");
ok("menor: bloqueado sem a autorização marcada", await bt.isDisabled());
await p.check("#ckResp"); await p.uncheck("#ckPol");
ok("menor: bloqueado sem aceitar a política", await bt.isDisabled());
await p.check("#ckPol");
ok("menor: liberado com tudo preenchido", await bt.isEnabled());
ok("menor: texto de ajuda do nome", /Não precisa ser o nome completo/.test(await p.locator(".ajuda").innerText()) && /Nenhum outro usuário vai ver esse nome/.test(await p.locator(".ajuda").innerText()));
await shot("04b-menor-preenchido.png");
await bt.click(); await p.waitForSelector("#btConta", { timeout: 8000 });
const perfil = (await mock()).db["users/" + uid];
ok("perfil do menor gravado", perfil && perfil.ageGroup === "menor" && perfil.guardianName === "Ana" && perfil.guardianConsent === true && !!perfil.guardianConsentAt && perfil.policyVersion === "1.0" && !!perfil.acceptedAt && !!perfil.createdAt, JSON.stringify(perfil));
await p.waitForFunction(() => window.YC.N.sync.estado === "ok", null, { timeout: 8000 }).catch(() => {});
let d = await prog();
ok("junção: card local A1 e card da nuvem B2 juntos", d.cards.A1 && d.cards.B2 && d.kanji["日"]?.m === true);
ok("junção: A1 fica com o estado mais recente (decorado) e o maior contador de erros", d.cards.A1.m === true && d.cards.A1.e === 5, JSON.stringify(d.cards.A1));
let nuvem = JSON.parse((await mock()).db["users/" + uid + "/packs/japones"].dados);
ok("junção também gravada na nuvem", nuvem.cards.A1?.m === true && !!nuvem.cards.B2);
ok("selo de sincronização na tela inicial", /Sincronizado/.test(await p.locator("[data-sync]").innerText()));
await shot("05-home-conectado.png");

// ---- gravação com espera (debounce)
const antes = (await mock()).log.filter((x) => x.startsWith("set:users/" + uid + "/packs")).length;
await p.evaluate(() => { const s = window.YC.S; s.decorou("cards", "C3"); s.errou("cards", "D4"); s.errou("cards", "D4"); });
await sleep(600);
ok("espera antes de gravar (não grava a cada toque)", (await mock()).log.filter((x) => x.startsWith("set:users/" + uid + "/packs")).length === antes);
await sleep(2600);
nuvem = JSON.parse((await mock()).db["users/" + uid + "/packs/japones"].dados);
const depois = (await mock()).log.filter((x) => x.startsWith("set:users/" + uid + "/packs")).length;
ok("uma gravação só depois da espera", depois === antes + 1 && nuvem.cards.C3?.m === true && nuvem.cards.D4?.e === 2, (depois - antes) + " gravação(ões)");

// ---- sem internet: continua salvando no aparelho
await p.evaluate(() => { window.__mockOffline = true; window.YC.S.decorou("cards", "E5"); }); await sleep(2800);
ok("sem internet: status offline e salvo no aparelho", (await p.evaluate(() => window.YC.N.sync.estado)) === "offline" && (await prog()).cards.E5?.m === true);
await p.evaluate(() => { window.__mockOffline = false; window.dispatchEvent(new Event("online")); }); await sleep(800);
nuvem = JSON.parse((await mock()).db["users/" + uid + "/packs/japones"].dados);
ok("internet de volta: sincroniza o que faltou", !!nuvem.cards.E5?.m && (await p.evaluate(() => window.YC.N.sync.estado)) === "ok");

// ---- Minha conta
await p.goto(BASE + "/#/conta"); await p.waitForSelector("#btBaixar", { timeout: 8000 });
ok("Minha conta: e-mail e status", (await p.locator(".conta").first().innerText()).includes("ana@teste.com"));
await shot("06-conta.png");
const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#btBaixar")]);
const meus = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
ok("Baixar meus dados: perfil + progresso", meus.conta.email === "ana@teste.com" && meus.perfil.guardianName === "Ana" && typeof meus.perfil.acceptedAt === "string" && !!meus.packs.japones.progresso.cards.B2);
await p.click("#btExcluir"); await sleep(150); await shot("07-conta-excluir-confirma.png"); await p.click("#btNaoExc");

// ---- Sair mantém a cópia local
await p.click("#btSair"); await p.waitForSelector("#btEntrar", { timeout: 8000 });
ok("Sair: volta para o botão Entrar e mantém o progresso local", !!(await prog()).cards.B2 && (await mock()).atual === null);

// ---- Entrar de novo com e-mail + excluir a conta (com reautenticação por senha)
await p.click("#btEntrar"); await p.waitForSelector("#email"); await p.fill("#email", "ana@teste.com"); await p.fill("#senha", "errada"); await p.click("#btEntrarEmail"); await sleep(300);
ok("senha errada: mensagem clara", /incorretos/.test(await p.locator("#msgEntrar").innerText()));
await p.fill("#senha", "segredo1"); await p.click("#btEntrarEmail"); await p.waitForSelector("#btConta", { timeout: 8000 });
ok("login de conta já ativada vai direto (sem pedir idade de novo)", true);
await p.evaluate(() => { window.__mockExigeLoginRecente = true; });
await p.goto(BASE + "/#/conta"); await p.waitForSelector("#btExcluir"); await p.click("#btExcluir"); await p.click("#btSimExc"); await sleep(100);
ok("excluir pede a senha", /senha/.test(await p.locator("#msgExc").innerText()));
await p.fill("#senhaExc", "segredo1"); await p.click("#btSimExc"); await p.waitForSelector("#btEntrar", { timeout: 8000 });
let mk = await mock();
ok("excluir: apaga perfil, progresso e a conta de login", !Object.keys(mk.db).some((k) => k.startsWith("users/" + uid)) && !mk.usuarios[uid] && mk.log.includes("reauth-senha:" + uid), mk.log.slice(-6).join(" "));
ok("excluir: progresso deste aparelho continua", !!(await prog()).cards.B2);

// ---- menor sem autorização: conta não fica
await p.evaluate(() => { window.__mockExigeLoginRecente = false; });
await p.click("#btEntrar"); await p.waitForSelector("#email"); await p.fill("#email", "bia@teste.com"); await p.fill("#senha", "segredo2"); await p.click("#btCriar");
await p.waitForSelector("#btMenor", { timeout: 8000 }); await p.click("#btMenor"); await p.click("#btSemAut");
await p.waitForSelector("#btSemConta", { timeout: 8000 }); await sleep(300);
mk = await mock();
ok("sem autorização: conta apagada e nada guardado", !mk.usuarios["e-bia@teste.com"] && !Object.keys(mk.db).some((k) => k.includes("bia")) && mk.atual === null);
await shot("08-menor-sem-autorizacao.png");
await p.click("#btSemConta"); await p.waitForSelector("#btEntrar");
ok("continua usando sem conta", await p.isVisible(".modos"));

// ---- adulto com Google
await p.click("#btEntrar"); await p.waitForSelector("#btGoogle"); await p.click("#btGoogle");
await p.waitForSelector("#btMaior", { timeout: 8000 }); await p.click("#btMaior"); await p.waitForSelector("#ckPol");
ok("adulto: precisa aceitar a política", await p.locator("#btAtivarConta").isDisabled());
await shot("09-adulto-politica.png");
await p.check("#ckPol"); await p.click("#btAtivarConta"); await p.waitForSelector("#btConta", { timeout: 8000 });
const pg = (await mock()).db["users/g-google@teste.com"];
ok("adulto: perfil sem dados de responsável", pg && pg.ageGroup === "adulto" && !("guardianName" in pg));
// excluir com Google: confirmação pelo Google
await p.evaluate(() => { window.__mockExigeLoginRecente = true; window.__mockReautenticado = false; });
await p.goto(BASE + "/#/conta"); await p.waitForSelector("#btExcluir"); await p.click("#btExcluir"); await p.click("#btSimExc"); await p.waitForSelector("#btEntrar", { timeout: 8000 });
mk = await mock();
ok("excluir conta Google: reautentica e apaga tudo", !mk.usuarios["g-google@teste.com"] && !Object.keys(mk.db).length && mk.log.some((x) => x.startsWith("reauth-google")));

// ---- política de privacidade
await p.goto(BASE + "/privacidade.html"); await p.waitForSelector(".pol");
const txt = await p.locator(".pol").innerText();
ok("política: versão, data, controlador e contato", /Versão 1\.0/.test(txt) && /13\/12\/2026/.test(txt) && /Daniel Isamu/.test(txt) && /yudaitoryu@gmail\.com/.test(txt));
ok("política: LGPD arts. 7, 14, 18 e 33", /13\.709\/2018/.test(txt) && /art\. 14/.test(txt) && /art\. 18/.test(txt) && /art\. 33/.test(txt));
ok("política: responsável de menores e hash da senha", /autorização do pai, da mãe ou do responsável/.test(txt) && /hash/.test(txt));
await shot("10-privacidade.png");
await p.screenshot({ path: path.join(TELAS, "10b-privacidade-inteira.png"), fullPage: true });
ok("sem erros de JavaScript", erros.length === 0, erros.join(" | "));
await ctx.close(); await nav.close();
const falhas = res.filter((x) => !x).length; console.log("\n" + (res.length - falhas) + "/" + res.length + " ok"); process.exit(falhas ? 1 : 0);
