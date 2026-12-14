// Teste ponta a ponta no tamanho de celular (Chrome headless via playwright-core).
// Com o Firebase configurado, os testes de login conferem o caminho com nuvem (sem criar contas).
// Uso: node testes/e2e.mjs <url-base> [pasta-prints] [apkg]
import { createRequire } from "node:module"; import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const BASE = (process.argv[2] || "http://localhost:8080").replace(/\/$/, "");
const TELAS = process.argv[3] || "testes/telas"; fs.mkdirSync(TELAS, { recursive: true });
const APKG = process.argv[4] || "/workspace/japones/anki/japones-toryu.apkg";
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const UA_CHROME = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const UA_FF = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";
const res = []; const ok = (nome, cond, det = "") => { res.push([cond ? "✅" : "❌", nome, det]); console.log(cond ? "✅" : "❌", nome, det); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (p, n) => p.screenshot({ path: path.join(TELAS, n) });

async function arrasta(p, lado) {
  const b = await p.locator("#carta").boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(x + lado * i * 30, y + i * 2); await sleep(15); }
  await p.mouse.up(); await sleep(450);
}
const atual = (p) => p.locator("#carta").getAttribute("data-id");
const reg = (p, tipo, id) => p.evaluate(([t, i]) => window.YC.S.dados[t][i] || null, [tipo, id]);

const nav = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
const ctx = await nav.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA_CHROME, acceptDownloads: true });
const p = await ctx.newPage(); const erros = []; p.on("pageerror", (e) => erros.push(e.message));
const pedidosFirebase = []; p.on("request", (r) => { if (["gstatic.com/firebasejs", "googleapis.com", "firebaseapp.com"].some((h) => r.url().includes(h))) pedidosFirebase.push(r.url()); });
await p.goto(BASE + "/", { waitUntil: "networkidle" }); await p.waitForSelector(".modos");
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: "networkidle" }); await p.waitForSelector(".modos");
await shot(p, "01-home.png");
ok("home com 4 modos", (await p.locator(".modo").count()) === 4);
ok("contatos no rodapé", (await p.locator(".contato").innerText()).includes("98850-7754"));
ok("botão instalar visível (Chrome Android)", await p.isVisible("[data-instalar]"));
// sem nuvem-config.js: login aparece como "em breve" e o Firebase nem é baixado
const comNuvem = await p.evaluate(() => window.YC.N.ativa);
if (comNuvem) {
  await p.waitForSelector("#btEntrar", { timeout: 15000 }).catch(() => {});
  ok("com configuração: botão Entrar e sem 'em breve'", await p.isVisible("#btEntrar") && !(await p.isVisible("#nuvemBreve")));
} else ok("sem configuração: login 'em breve', sem botão Entrar", await p.isVisible("#nuvemBreve") && !(await p.isVisible("#btEntrar")));
ok("link da Política de Privacidade na tela inicial", (await p.getAttribute("#linkPrivacidade", "href")) === "privacidade.html");
await p.goto(BASE + "/#/entrar"); await sleep(300);
if (comNuvem) ok("com configuração: #/entrar abre a tela de login", await p.isVisible("#btGoogle"));
else ok("sem configuração: #/entrar volta para a tela inicial", await p.isVisible(".modos"));
await p.goto(BASE + "/"); await p.waitForSelector(".modos");

// ---- Estudo
await p.click('[data-ir="estudo"]'); await p.waitForSelector("#carta");
const [X] = [await atual(p)];
await p.click("#btVer"); await sleep(200); ok("Tradução revela o verso", await p.isVisible("#carta .verso")); await shot(p, "02-estudo-traducao.png");
await arrasta(p, 1); ok("Estudo: arrastar à direita = decorei", (await reg(p, "cards", X))?.m === true, X);
const Y = await atual(p); await arrasta(p, -1); ok("Estudo: arrastar à esquerda = não decorei", (await reg(p, "cards", Y))?.e === 1, Y);
const Z = await atual(p); await p.click("#btNao"); await sleep(450);
for (let i = 0; i < 40; i++) {
  const id = await atual(p); const r = await reg(p, "cards", id);
  if (id === Y && (r?.e || 0) < 2) await p.click("#btNao"); else if (id === Y || id === Z) await p.click("#btSim"); else await p.click("#btNao");
  await sleep(380);
  const ry = await reg(p, "cards", Y), rz = await reg(p, "cards", Z); if (ry?.m && rz?.m) break;
}
const ry = await reg(p, "cards", Y), rz = await reg(p, "cards", Z);
ok("contagem de 'não decorei' antes de decorar", ry?.eAntes === 2 && rz?.eAntes === 1, "Y=" + ry?.eAntes + " Z=" + rz?.eAntes);
await shot(p, "03-estudo.png");

// ---- Reforço
await p.goto(BASE + "/#/reforco"); await p.waitForSelector("#carta");
const ordem = await p.evaluate(() => { const s = window.YC.S; return Object.entries(s.dados.cards).filter(([, r]) => r.m).sort((a, b) => (b[1].eAntes || 0) - (a[1].eAntes || 0)).map(([k]) => k); });
const prim = await atual(p); ok("Reforço: mais errados primeiro", prim === Y && ordem[0] === Y, "1º=" + prim + " esperado=" + Y);
await shot(p, "04-reforco.png");
await arrasta(p, 1); ok("Reforço: 2º card é o Z", (await atual(p)) === Z);
await arrasta(p, -1); ok("Reforço: esquerda devolve ao Estudo", (await reg(p, "cards", Z))?.m === false);

// ---- Kanji
await p.goto(BASE + "/#/kanji"); await p.waitForSelector("#carta"); await p.click("#btVer"); await sleep(200); await shot(p, "05-kanji.png");
const k1 = await atual(p); await arrasta(p, 1);
ok("Kanji: arrastar à direita decora", (await reg(p, "kanji", k1))?.m === true, k1);
// os outros kanji do teste são marcados direto no progresso (a fila de "Aprender" segue a ordem da lista)
await p.evaluate(() => { for (const k of ["本", "語", "何"]) window.YC.S.decorou("kanji", k); });
const dec = await p.evaluate(() => [...window.YC.S.decoradosKanji()].sort().join(""));
ok("Kanji: decorados", [...dec].length === 4, dec);

// ---- Conversação
await p.goto(BASE + "/#/conversa"); await p.waitForSelector("#carta"); await shot(p, "06-conversa.png");
let achou = false;
for (let i = 0; i < 90; i++) { const t = await p.locator("#carta .frente").innerText(); if (t.includes("日本語")) { achou = true; break; } if (t.includes("にほんご")) break; await p.click("#btSim"); await sleep(380); }
ok("Conversação: kanji decorado substitui o kana", achou);
await p.click("#btNao"); await sleep(450);
ok("Conversação: esquerda mostra respostas com romaji e tradução", (await p.locator(".resp").count()) >= 2 && (await p.locator("#carta .r").innerText()).length > 0);
ok("Respostas também trocam o kana pelo kanji decorado", !(await p.locator("#respostas").innerText()).includes("にほんご"));
await shot(p, "07-conversa-respostas.png");
await p.click("#btAdd"); await sleep(300);
const extras = await p.evaluate(() => window.YC.S.dados.extras.length);
ok("Adicionar ao modo Estudo", extras >= 2, extras + " cards");
await p.goto(BASE + "/#/estudo"); await p.waitForSelector(".chip");
ok("grupo 'Da conversação' no Estudo", (await p.locator(".chips").innerText()).includes("Da conversação"));

// ---- Importar .apkg
await p.goto(BASE + "/#/importar"); await p.waitForSelector("#arq");
await p.setInputFiles("#arq", APKG); await p.waitForSelector("#btImp", { timeout: 30000 }).catch(() => {});
const msg = await p.locator("#msg").innerText(); ok("Importar japones-toryu.apkg", /226 notas/.test(msg), msg);
const mapa = await p.evaluate(() => [...document.querySelectorAll("[data-papel]")].map((s) => s.dataset.papel + "=" + s.selectedOptions[0].text.split(" — ")[0]).join(", "));
ok("mapeamento adivinhado", /frente=Frente/.test(mapa) && /traducao=Portugues/.test(mapa), mapa);
await shot(p, "08-importar.png");
await p.click("#btImp"); await sleep(300);
ok("baralho importado salvo", (await p.evaluate(() => window.YC.S.baralhos()[0]?.cards.length)) === 226);
// anki21b sintético: a mesma coleção comprimida em zstd
if (zlib.zstdCompressSync) {
  const JSZip = require(path.resolve("vendor/jszip.min.js"));
  const z = await JSZip.loadAsync(fs.readFileSync(APKG)); const nome = z.file("collection.anki21") ? "collection.anki21" : "collection.anki2";
  const col = await z.file(nome).async("nodebuffer"); const n = new JSZip(); n.file("collection.anki21b", zlib.zstdCompressSync(col)); n.file("media", "{}");
  const arq = "/tmp/teste-anki21b.apkg"; fs.writeFileSync(arq, await n.generateAsync({ type: "nodebuffer" }));
  await p.goto(BASE + "/#/importar"); await p.waitForSelector("#arq"); await p.setInputFiles("#arq", arq); await p.waitForSelector("#btImp", { timeout: 30000 }).catch(() => {});
  const m2 = await p.locator("#msg").innerText(); ok("Importar anki21b (zstd)", /anki21b/.test(m2) && /226/.test(m2), m2);
}
// arquivo inválido
fs.writeFileSync("/tmp/ruim.apkg", "nada"); await p.goto(BASE + "/#/importar"); await p.waitForSelector("#arq"); await p.setInputFiles("#arq", "/tmp/ruim.apkg"); await sleep(1500);
ok("erro claro em PT para .apkg inválido", /não é um \.apkg válido/.test(await p.locator("#msg").innerText()));

// ---- Backup
await p.goto(BASE + "/#/progresso"); await p.waitForSelector("#btExp");
const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#btExp")]); const bk = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
ok("exportar progresso (JSON)", bk.app === "yudai-cards" && !!bk.progresso.cards[X]);
await shot(p, "09-progresso.png");

// ---- Offline
await p.goto(BASE + "/"); await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
await p.reload({ waitUntil: "networkidle" }); await sleep(1500);
await ctx.setOffline(true);
let off = false; try { await p.reload({ waitUntil: "load" }); await p.waitForSelector(".modos", { timeout: 8000 }); await p.goto(BASE + "/#/kanji"); await p.waitForSelector("#carta", { timeout: 8000 }); off = true; } catch (e) {}
ok("funciona offline depois do primeiro acesso", off);
await ctx.setOffline(false);
if (comNuvem) {
  // o SDK e o Auth podem ser pedidos; o cadastro é testado em testes/real-firebase.mjs contra o projeto de verdade
  ok("com configuração: SDK do Firebase baixado", pedidosFirebase.some((u) => u.includes("gstatic.com/firebasejs")), pedidosFirebase.length + " pedidos");
} else ok("sem configuração: nenhum pedido ao Firebase", pedidosFirebase.length === 0, pedidosFirebase.join(" "));
ok("sem erros de JavaScript", erros.length === 0, erros.join(" | "));
await ctx.close();

// ---- Firefox Android: botão instalar + dica
const c2 = await nav.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA_FF });
const p2 = await c2.newPage(); await p2.goto(BASE + "/", { waitUntil: "networkidle" }); await p2.waitForSelector(".modos");
const vis = await p2.isVisible("[data-instalar]"); await p2.click("[data-instalar]"); await sleep(200);
const dica = await p2.locator("[data-instalar-dica]").innerText();
ok("Firefox: botão visível e dica do Firefox", vis && /Firefox/.test(dica), dica);
await p2.screenshot({ path: path.join(TELAS, "10-instalar-firefox.png") });
await c2.close(); await nav.close();
const falhas = res.filter((r) => r[0] === "❌").length; console.log("\n" + (res.length - falhas) + "/" + res.length + " ok"); process.exit(falhas ? 1 : 0);
