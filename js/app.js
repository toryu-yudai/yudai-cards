import { carregaPack } from "./core/pack.js";
import { criaStore } from "./core/store.js";
import { renderiza, semMarcas } from "./core/marcacao.js";
import { filaEstudo, filaReforco, reinsere, embaralha } from "./core/agenda.js";
import { arrastavel } from "./ui/swipe.js";
import { lerApkg, adivinha } from "./core/apkg.js";
import { criaNuvem } from "./core/nuvem.js";
import { blocoHome, textoSync, telaEntrar, telaBoasVindas, telaConta } from "./ui/conta.js";

const CONTATO = { whatsapp: "https://wa.me/5544988507754", whatsappTexto: "WhatsApp: (44) 98850-7754", email: "yudaitoryu@gmail.com" };
const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let P, S; // pack carregado e store de progresso
const N = criaNuvem(); // conta opcional + sincronização (desligada sem nuvem-config.js)
const estado = { fila: [], modo: "", aberta: false, convAtual: null, convFila: [], kanjiAba: "aprender" };

function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2200); }
const regCard = (id) => S.dados.cards[id];
const regKanji = (id) => S.dados.kanji[id];

// ---------- cards de todas as origens ----------
function cardsExtras() {
  // cards criados pelo botão "Adicionar ao modo Estudo" da Conversação
  return S.dados.extras.map((x) => ({ id: x.id, grupo: "Da conversação", frente: x.jp, romaji: x.romaji, traducao: x.pt, marcado: true }));
}
function cardsImportados() {
  return S.baralhos().flatMap((b) => b.cards.map((c) => ({ ...c, grupo: "📥 " + b.nome })));
}
function todosCards() { return [...P.cards, ...cardsImportados(), ...cardsExtras()]; }
function grupos() { const g = []; for (const c of todosCards()) if (!g.includes(c.grupo)) g.push(c.grupo); return g; }
function gruposAtivos() { const g = grupos(); const sel = S.dados.grupos; return sel ? g.filter((x) => sel.includes(x) || !S.dados.gruposConhecidos?.includes(x)) : g; }
function cardsSelecionados() { const at = gruposAtivos(); return todosCards().filter((c) => at.includes(c.grupo)); }
const kanjiCard = (k) => ({ id: k.kanji, grupo: "Kanji N5", k });

// ---------- roteador ----------
const ctxConta = { $app, topo: (t) => topo(t), esc, toast, N };
let esperandoConta = false; // tela de conta aberta enquanto o login ainda carrega
const telaDeConta = (f) => () => {
  esperandoConta = false;
  if (!N.ativa) { location.hash = ""; return; }
  if (N.fase === "carregando") { esperandoConta = true; $app.innerHTML = topo("Conta") + '<div class="caixa">⏳ Conectando à sua conta…</div>'; return; }
  f(ctxConta);
};
const rotas = { "": home, estudo: () => sessao("estudo"), reforco: () => sessao("reforco"), conversa: conversa, kanji: () => sessao("kanji"), importar: importar, progresso: progresso,
  entrar: telaDeConta(telaEntrar), boasvindas: telaDeConta(telaBoasVindas), conta: telaDeConta(telaConta) };
const rotaAtual = () => location.hash.replace(/^#\/?/, "");
function vai() { const r = rotaAtual(); (rotas[r] || home)(); window.scrollTo(0, 0); }
// mudanças da conta/sincronização: atualiza o selo de status e as telas que mostram o estado
N.ouvir((tipo) => {
  if (tipo === "sync") { document.querySelectorAll("[data-sync]").forEach((el) => (el.textContent = textoSync(N))); return; }
  if (!P) return;
  const r = rotaAtual();
  if (tipo === "fase") {
    if (N.fase === "carregando") { if (r === "") vai(); return; }
    if (r === "entrar" && (N.fase === "ativar" || N.fase === "reaceitar")) location.hash = "#/boasvindas";
    else if (r === "entrar" && N.fase === "ativa") { toast("Conectado! Seu progresso está sincronizando ☁️"); location.hash = ""; }
    else if (r === "" || r === "conta" || esperandoConta) vai();
  }
  if (tipo === "progresso" && (r === "" || r === "progresso")) vai();
});
window.addEventListener("hashchange", vai);

function topo(titulo) { return '<div class="topo"><button class="voltar" aria-label="Voltar" onclick="location.hash=\'\'">←</button><h1>' + esc(titulo) + "</h1></div>"; }

// ---------- tela inicial ----------
function home() {
  const m = P.manifesto, nm = m.nomesModos || {};
  const tc = todosCards(), dec = tc.filter((c) => regCard(c.id)?.m).length;
  const kd = S.decoradosKanji().size;
  const item = (rota, ic, nome, desc, n) => '<button class="modo" data-ir="' + rota + '"><span class="ic">' + ic + '</span><span><b>' + esc(nome) + '</b><small>' + esc(desc) + '</small></span><span class="n">' + n + "</span></button>";
  $app.innerHTML =
    '<div class="marca"><img src="img/logo.png" alt="Logo Yūdai"><div><h1>Yūdai Cards</h1><p>' + esc(m.nome) + " · " + esc(m.descricao) + "</p></div></div>" +
    '<div class="instalar oculto" data-instalar-bloco><button class="bt pri" data-instalar>📲 Instalar app</button><p class="instalar-dica oculto" data-instalar-dica></p></div>' +
    '<div class="modos">' +
    (m.modos.estudo ? item("estudo", "📖", nm.estudo || "Estudo", "Arraste: direita decorei, esquerda não decorei", (tc.length - dec) + " a estudar") : "") +
    (m.modos.reforco ? item("reforco", "🔁", nm.reforco || "Reforço", "Revise o que já decorou, os mais difíceis primeiro", dec + " decorados") : "") +
    (m.modos.conversacao ? item("conversa", "💬", nm.conversacao || "Conversação", "Responda perguntas em voz alta ou de cabeça", P.frases.length + " frases") : "") +
    (m.modos.kanji ? item("kanji", "🈁", nm.kanji || "Kanji", "Kanji decorado aparece nas frases da conversação", kd + "/" + P.kanji.length) : "") +
    "</div>" +
    '<div class="nuvem">' + blocoHome(N, esc) + "</div>" +
    '<div class="linha"><button class="bt" data-ir="importar">📥 Importar .apkg</button><button class="bt" data-ir="progresso">📊 Progresso e backup</button></div>' +
    '<div class="contato"><h2>Sugestões, feedbacks e parcerias:</h2><p><a href="' + CONTATO.whatsapp + '" target="_blank" rel="noopener">' + CONTATO.whatsappTexto + '</a></p><p><a href="mailto:' + CONTATO.email + '">' + CONTATO.email + "</a></p></div>" +
    '<div class="apoio" id="apoio"><b>Me apoie a continuar melhorando:</b><div class="pix"><span>Pix (celular): (44) 98850-7754</span><button class="bt-copia" id="btCopia" data-chave="44988507754">Copiar chave</button></div><small id="copiaMsg" aria-live="polite">Qualquer valor já ajuda 🧡</small></div>' +
    '<div class="rodape">Criado por Daniel Isamu · Yūdai Cards · <a href="privacidade.html" id="linkPrivacidade">Política de Privacidade</a></div>';
  document.getElementById("btCopia").onclick = async (e) => {
    const chave = e.currentTarget.dataset.chave; let ok = false;
    try { await navigator.clipboard.writeText(chave); ok = true; } catch {
      try { const t = document.createElement("textarea"); t.value = chave; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); ok = document.execCommand("copy"); t.remove(); } catch {}
    }
    const m = document.getElementById("copiaMsg"); if (!m) return;
    m.textContent = ok ? "Chave copiada!" : "Não consegui copiar. A chave é 44988507754.";
    setTimeout(() => { if (m.isConnected) m.textContent = "Qualquer valor já ajuda 🧡"; }, 2500);
  };
  $app.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => (location.hash = "#/" + b.dataset.ir)));
  window.LAB_INSTALAR && window.LAB_INSTALAR.atualiza();
}

// ---------- sessões com cartas (Estudo, Reforço, Kanji) ----------
function sessao(modo) {
  estado.modo = modo; estado.aberta = false;
  const nm = P.manifesto.nomesModos || {};
  if (modo === "estudo") estado.fila = filaEstudo(cardsSelecionados(), regCard);
  if (modo === "reforco") estado.fila = filaReforco(todosCards(), regCard);
  if (modo === "kanji") {
    const ks = P.kanji.map(kanjiCard);
    estado.fila = estado.kanjiAba === "aprender" ? filaEstudo(ks, regKanji) : filaReforco(ks, regKanji);
  }
  estado.total = estado.fila.length;
  let extra = "";
  if (modo === "estudo") {
    const at = gruposAtivos();
    extra = '<div class="chips" id="chips">' + grupos().map((g) => '<button class="chip' + (at.includes(g) ? " on" : "") + '" data-g="' + esc(g) + '">' + esc(g) + "</button>").join("") + "</div>";
  }
  if (modo === "kanji") extra = '<div class="chips"><button class="chip' + (estado.kanjiAba === "aprender" ? " on" : "") + '" data-aba="aprender">Aprender</button><button class="chip' + (estado.kanjiAba === "decorados" ? " on" : "") + '" data-aba="decorados">Revisar decorados (' + S.decoradosKanji().size + ")</button></div>";
  const rot = modo === "estudo" || (modo === "kanji" && estado.kanjiAba === "aprender") ? ["Não decorei", "Decorei"] : modo === "kanji" ? ["Esqueci", "Ainda sei"] : ["Esqueci → Estudo", "Ainda sei"];
  estado.rot = rot;
  $app.innerHTML = topo(modo === "estudo" ? nm.estudo || "Estudo" : modo === "reforco" ? nm.reforco || "Reforço" : nm.kanji || "Kanji") + extra +
    '<div class="barra"><i id="barra"></i></div><div class="info" id="info"></div><div class="palco" id="palco"></div>' +
    '<div class="acoes"><button class="bt no" id="btNao">← ' + rot[0] + '</button><button class="bt" id="btVer">Tradução</button><button class="bt ok" id="btSim">' + rot[1] + " →</button></div>";
  $app.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => {
    const at = gruposAtivos(), g = b.dataset.g;
    const novo = at.includes(g) ? at.filter((x) => x !== g) : [...at, g];
    S.dados.grupos = novo; S.dados.gruposConhecidos = grupos(); S.salva(); sessao("estudo");
  }));
  $app.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => { estado.kanjiAba = b.dataset.aba; sessao("kanji"); }));
  document.getElementById("btVer").onclick = () => abre();
  document.getElementById("btSim").onclick = () => estado.ctl && estado.ctl.voa(1);
  document.getElementById("btNao").onclick = () => estado.ctl && estado.ctl.voa(-1);
  mostraCarta();
}
function htmlCarta(c) {
  const fonte = P.manifesto.classeFonte || "";
  if (c.k) {
    const k = c.k, d = S.decoradosKanji();
    return '<div class="frente kanji ' + fonte + '">' + esc(k.kanji) + '</div><div class="verso"><dl class="leituras ' + fonte + '">' +
      (k.on.length ? "<dt>ON</dt><dd>" + k.on.map((x) => esc(x.kana) + " <small>(" + esc(x.romaji) + ")</small>").join(", ") + "</dd>" : "") +
      (k.kun.length ? "<dt>KUN</dt><dd>" + k.kun.map((x) => esc(x.kana) + " <small>(" + esc(x.romaji) + ")</small>").join(", ") + "</dd>" : "") +
      '</dl><div class="pt">' + esc(k.pt) + '</div><div class="ex ' + fonte + '">Ex.: ' + esc(k.exemplo.palavra) + " (" + esc(k.exemplo.leitura) + ") — " + esc(k.exemplo.romaji) + " — " + esc(k.exemplo.pt) + "</div></div>";
  }
  const dec = S.decoradosKanji();
  const frente = c.marcado ? renderiza(c.frente, dec) : c.frente;
  const longa = [...frente].length > 8 ? " longa" : "";
  const le = c.leitura && c.leitura !== frente ? '<div class="le ' + fonte + '">' + esc(c.leitura) + "</div>" : "";
  return '<div class="frente ' + fonte + longa + '">' + esc(frente) + '</div><div class="verso">' + le +
    (c.romaji ? '<div class="ro">' + esc(c.romaji) + "</div>" : "") + (c.traducao && c.traducao !== c.romaji ? '<div class="pt">' + esc(c.traducao) + "</div>" : "") +
    (c.extra ? '<div class="ex ' + fonte + '">' + esc(c.extra) + "</div>" : "") + "</div>";
}
function abre() { const el = document.querySelector(".carta:not(.atras)"); if (!el) return; estado.aberta = !estado.aberta; el.classList.toggle("aberta", estado.aberta); }
function mostraCarta() {
  const palco = document.getElementById("palco"), info = document.getElementById("info"), barra = document.getElementById("barra");
  const modo = estado.modo, feitos = estado.total - estado.fila.length;
  barra.style.width = (estado.total ? (100 * feitos) / estado.total : 100) + "%";
  estado.aberta = false;
  if (!estado.fila.length) {
    estado.ctl = null;
    const msg = modo === "estudo" ? (estado.total ? ["Tudo decorado por aqui! 🎉", "Vá ao Reforço para revisar."] : ["Nada para estudar nesses grupos.", "Escolha outros grupos acima."]) :
      modo === "reforco" ? (estado.total ? ["Rodada de reforço concluída! 💪", "Toque para começar outra."] : ["Ainda não há cards decorados.", "Decore alguns no Estudo primeiro."]) :
      estado.kanjiAba === "aprender" ? ["Todos os kanji decorados! 🐉", "Revise em 'Revisar decorados'."] : ["Nenhum kanji decorado ainda.", "Comece em 'Aprender'."];
    palco.innerHTML = '<div class="vazio" id="vazio"><div><b>' + msg[0] + "</b>" + msg[1] + "</div></div>";
    if (modo === "reforco" && estado.total) document.getElementById("vazio").onclick = () => sessao("reforco");
    info.textContent = ""; return;
  }
  const c = estado.fila[0], prox = estado.fila[1];
  const r = (c.k ? regKanji : regCard)(c.id);
  info.textContent = (modo === "reforco" || (modo === "kanji" && estado.kanjiAba === "decorados") ? "Restam " + estado.fila.length + " · errou " + (r?.eAntes || 0) + "× antes de decorar" : "Faltam " + estado.fila.length + (r?.e ? " · não decorei " + r.e + "×" : ""));
  palco.innerHTML = (prox ? '<div class="carta atras">' + htmlCarta(prox) + "</div>" : "") +
    '<div class="carta" id="carta" data-id="' + esc(c.id) + '"><span class="dica d">' + estado.rot[1].toUpperCase() + '</span><span class="dica e">' + estado.rot[0].toUpperCase() + "</span>" + htmlCarta(c) + '<div class="grupo">' + esc(c.grupo) + " · toque para ver a tradução</div></div>";
  estado.ctl = arrastavel(document.getElementById("carta"), { aoDireita: () => responde(true), aoEsquerda: () => responde(false), aoToque: abre });
}
function responde(sim) {
  const c = estado.fila.shift(), tipo = c.k ? "kanji" : "cards", modo = estado.modo;
  const aprender = modo === "estudo" || (modo === "kanji" && estado.kanjiAba === "aprender");
  if (aprender) { if (sim) S.decorou(tipo, c.id); else { S.errou(tipo, c.id); reinsere(estado.fila, c); } }
  else { if (sim) S.lembrou(tipo, c.id); else { S.voltaEstudo(tipo, c.id); toast(modo === "kanji" ? "Voltou para 'Aprender'" : "Voltou para o Estudo"); } }
  mostraCarta();
}

// ---------- Conversação (infinita) ----------
function proximaFrase() {
  if (!estado.convFila.length) estado.convFila = embaralha(P.frases);
  return estado.convFila.shift();
}
function conversa() {
  estado.modo = "conversa";
  $app.innerHTML = topo((P.manifesto.nomesModos || {}).conversacao || "Conversação") +
    '<div class="info" id="info">Responda em japonês. Direita: consegui · Esquerda: ver respostas</div><div class="palco" id="palco"></div>' +
    '<div class="acoes"><button class="bt no" id="btNao">← Ver respostas</button><span></span><button class="bt ok" id="btSim">Consegui →</button></div><div id="revela"></div>';
  estado.convAtual = proximaFrase(); mostraFrase();
}
function mostraFrase() {
  const f = estado.convAtual, dec = S.decoradosKanji(), fonte = P.manifesto.classeFonte || "";
  const c = S.dados.conversa[f.id] || { ok: 0, ver: 0 };
  document.getElementById("revela").innerHTML = "";
  document.getElementById("palco").innerHTML = '<div class="carta" id="carta" data-frase="' + f.id + '"><span class="dica d">CONSEGUI</span><span class="dica e">VER RESPOSTAS</span><div class="frente longa ' + fonte + '">' + esc(renderiza(f.pergunta.jp, dec)) + '</div><div class="grupo">' + esc(f.tema) + " · consegui " + c.ok + "×</div></div>";
  const btS = document.getElementById("btSim"), btN = document.getElementById("btNao");
  btN.textContent = "← Ver respostas"; btS.textContent = "Consegui →";
  const ctl = arrastavel(document.getElementById("carta"), { aoDireita: () => { S.conversa(f.id, "ok"); toast("Boa! 🎉"); proxima(); }, aoEsquerda: () => revela(), aoToque: () => {} });
  btS.onclick = () => ctl.voa(1); btN.onclick = () => ctl.voa(-1);
}
function proxima() { estado.convAtual = proximaFrase(); mostraFrase(); }
function revela() {
  const f = estado.convAtual, dec = S.decoradosKanji(), fonte = P.manifesto.classeFonte || "";
  S.conversa(f.id, "ver");
  const ja = S.dados.extras.some((x) => x.frase === f.id);
  document.getElementById("palco").innerHTML = '<div class="carta aberta" id="carta"><span class="dica d">PRÓXIMA</span><span class="dica e">PRÓXIMA</span><div class="perg-info"><div class="frente longa ' + fonte + '">' + esc(renderiza(f.pergunta.jp, dec)) + '</div><div class="r">' + esc(f.pergunta.romaji) + '</div><div class="pt">' + esc(f.pergunta.pt) + '</div></div><div class="grupo">arraste para a próxima</div></div>';
  document.getElementById("revela").innerHTML = '<div class="respostas" id="respostas"><h3>Respostas possíveis</h3>' +
    f.respostas.map((r) => '<div class="resp"><div class="j ' + fonte + '">' + esc(renderiza(r.jp, dec)) + '</div><div class="r">' + esc(r.romaji) + '</div><div class="p">' + esc(r.pt) + "</div></div>").join("") +
    '<button class="bt pri" id="btAdd" style="width:100%;margin-top:10px"' + (ja ? " disabled" : "") + ">" + (ja ? "✓ Já está no modo Estudo" : "➕ Adicionar ao modo Estudo") + "</button></div>";
  const btS = document.getElementById("btSim"), btN = document.getElementById("btNao");
  const ctl = arrastavel(document.getElementById("carta"), { aoDireita: proxima, aoEsquerda: proxima, aoToque: () => {} });
  btN.textContent = "Próxima"; btS.textContent = "Próxima →"; btS.onclick = () => ctl.voa(1); btN.onclick = () => ctl.voa(-1);
  document.getElementById("btAdd").onclick = (e) => { adicionaAoEstudo(f); e.target.disabled = true; e.target.textContent = "✓ Adicionado ao modo Estudo"; };
}
// Cria cards de Estudo com a pergunta e cada resposta, e devolve ao Estudo os cards do baralho ligados à frase.
function adicionaAoEstudo(f) {
  const novos = [{ id: "fr:" + f.id + ":p", frase: f.id, ...f.pergunta }, ...f.respostas.map((r, i) => ({ id: "fr:" + f.id + ":r" + i, frase: f.id, ...r }))];
  const agora = Date.now();
  for (const n of novos) if (!S.dados.extras.some((x) => x.id === n.id)) S.dados.extras.push({ ...n, em: agora });
  for (const id of f.cards || []) { const r = S.dados.cards[id]; if (r && r.m) { r.m = false; r.eAntes = null; r.t = agora; } }
  if (S.dados.grupos && !S.dados.grupos.includes("Da conversação")) S.dados.grupos.push("Da conversação");
  S.salva(); toast(novos.length + " cards foram para o Estudo");
}

// ---------- Importar .apkg ----------
function importar() {
  $app.innerHTML = topo("Importar .apkg") + '<div class="caixa"><p>Escolha um baralho do Anki (.apkg). Ele vira um grupo novo no Estudo, salvo só neste aparelho.</p><input type="file" id="arq" accept=".apkg,.colpkg,application/zip,application/octet-stream"><p id="msg" class="info"></p><div id="mapa"></div></div>' +
    '<div class="caixa"><b>Baralhos importados</b><div id="lista"></div></div>';
  listaImportados();
  document.getElementById("arq").onchange = async (e) => {
    const arq = e.target.files[0]; if (!arq) return;
    const msg = document.getElementById("msg"); msg.className = "info"; msg.textContent = "Lendo " + arq.name + "…";
    try {
      const r = await lerApkg(arq);
      msg.className = "info sucesso"; msg.textContent = r.total + " notas encontradas (formato " + r.formato + ").";
      mostraMapa(r, arq.name.replace(/\.(apkg|colpkg)$/i, ""));
    } catch (err) { msg.className = "info erro"; msg.textContent = err.message; }
  };
}
function mostraMapa(r, nome) {
  const t = r.tipos[0];
  const m = adivinha(t.campos);
  const sel = (papel, rot, opcional) => '<label>' + rot + '</label><select data-papel="' + papel + '">' + (opcional ? '<option value="-1">(nenhum)</option>' : "") + t.campos.map((c, i) => '<option value="' + i + '"' + (m[papel] === i ? " selected" : "") + ">" + esc(c) + " — " + esc((t.notas[0].campos[i] || "").slice(0, 30)) + "</option>").join("") + "</select>";
  const rot = P.manifesto.rotulos || {};
  document.getElementById("mapa").innerHTML = (r.tipos.length > 1 ? '<p class="info">Usando o tipo de nota com mais cards: <b>' + esc(t.nome) + "</b> (" + t.notas.length + " notas).</p>" : "") +
    '<label>Nome do baralho</label><input type="text" id="nome" value="' + esc(nome) + '">' +
    sel("frente", (rot.frente || "Frente") + " (aparece no card)") + sel("leitura", rot.leitura || "Leitura", true) + sel("romaji", rot.romaji || "Romaji", true) + sel("traducao", rot.traducao || "Tradução", true) + sel("extra", rot.extra || "Extra", true) +
    '<div class="amostra" id="amostra"></div><button class="bt pri" id="btImp" style="width:100%;margin-top:12px">Importar ' + t.notas.length + " cards</button>";
  const pegaMapa = () => Object.fromEntries([...document.querySelectorAll("[data-papel]")].map((s) => [s.dataset.papel, +s.value]));
  const amostra = () => { const mm = pegaMapa(), n = t.notas[0].campos; document.getElementById("amostra").textContent = "Exemplo: " + [mm.frente, mm.leitura, mm.romaji, mm.traducao].map((i) => (i >= 0 ? n[i] : "")).filter(Boolean).join(" · "); };
  document.querySelectorAll("[data-papel]").forEach((s) => (s.onchange = amostra)); amostra();
  document.getElementById("btImp").onclick = () => {
    const mm = pegaMapa(), nomeB = document.getElementById("nome").value.trim() || nome;
    const v = (n, i) => (i >= 0 ? n.campos[i] || "" : "");
    const idB = "imp" + Date.now().toString(36);
    const cards = t.notas.map((n) => ({ id: idB + ":" + (n.guid || n.id), frente: v(n, mm.frente), leitura: v(n, mm.leitura), romaji: v(n, mm.romaji), traducao: v(n, mm.traducao), extra: v(n, mm.extra) })).filter((c) => c.frente);
    try { S.salvaBaralhos([...S.baralhos(), { id: idB, nome: nomeB, criado: Date.now(), cards }]); }
    catch { const msg = document.getElementById("msg"); msg.className = "info erro"; msg.textContent = "Não coube no armazenamento do navegador. Tente um baralho menor."; return; }
    toast(cards.length + " cards importados"); document.getElementById("mapa").innerHTML = '<p class="sucesso">✓ ' + cards.length + ' cards importados em "' + esc(nomeB) + '". Eles já aparecem no Estudo.</p>'; listaImportados();
  };
}
function listaImportados() {
  const l = S.baralhos(), el = document.getElementById("lista");
  el.innerHTML = l.length ? l.map((b) => '<div class="stat"><span>' + esc(b.nome) + " (" + b.cards.length + ')</span><button class="bt" data-rm="' + b.id + '">Remover</button></div>').join("") : '<p class="info">Nenhum ainda.</p>';
  el.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { if (confirm("Remover esse baralho importado?")) { S.salvaBaralhos(S.baralhos().filter((x) => x.id !== b.dataset.rm)); listaImportados(); } }));
}

// ---------- Progresso e backup ----------
function progresso() {
  const tc = todosCards(), dec = tc.filter((c) => regCard(c.id)?.m).length;
  const conv = Object.values(S.dados.conversa).reduce((a, c) => a + c.ok, 0);
  const dificeis = filaReforco(tc, regCard).slice(0, 5);
  $app.innerHTML = topo("Progresso e backup") + '<div class="caixa">' +
    '<div class="stat"><span>Cards decorados</span><b>' + dec + " / " + tc.length + "</b></div>" +
    '<div class="stat"><span>Kanji decorados</span><b>' + S.decoradosKanji().size + " / " + P.kanji.length + "</b></div>" +
    '<div class="stat"><span>Respostas "consegui" na conversação</span><b>' + conv + "</b></div>" +
    (dificeis.length ? '<p class="info">Mais difíceis (primeiros no Reforço): ' + dificeis.map((c) => esc(semMarcas(c.frente)) + " (" + (regCard(c.id).eAntes || 0) + "×)").join(", ") + "</p>" : "") + "</div>" +
    '<div class="caixa"><b>Backup</b><p class="info">O progresso fica salvo neste navegador. Exporte um arquivo para guardar ou passar para outro aparelho.</p><div class="linha" style="padding:0"><button class="bt pri" id="btExp">⬇️ Exportar progresso</button><label class="bt">⬆️ Importar backup<input type="file" id="arqP" accept=".json,application/json" hidden></label></div><p id="msgP" class="info"></p><button class="bt no" id="btZera" style="margin-top:8px">Zerar progresso</button></div>' +
    '<div class="caixa"><b>Fontes</b><p class="info">Kanji: ' + esc(P.fonteKanji) + "</p></div>";
  document.getElementById("btExp").onclick = () => {
    const blob = new Blob([S.exporta()], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "yudai-cards-" + P.manifesto.id + "-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  document.getElementById("arqP").onchange = async (e) => {
    const m = document.getElementById("msgP");
    try { S.importa(await e.target.files[0].text()); m.className = "info sucesso"; m.textContent = "Backup restaurado!"; setTimeout(progresso, 600); } catch (err) { m.className = "info erro"; m.textContent = err.message || "Arquivo inválido."; }
  };
  document.getElementById("btZera").onclick = () => { if (confirm("Apagar todo o progresso deste pack?")) { S.zera(); progresso(); } };
}

// teclado (computador): ← → e espaço
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input,select,textarea")) return;
  if (e.key === "ArrowRight") document.getElementById("btSim")?.click();
  if (e.key === "ArrowLeft") document.getElementById("btNao")?.click();
  if (e.key === " " && document.getElementById("btVer")) { e.preventDefault(); abre(); }
});

// ---------- início ----------
(async () => {
  try {
    const idx = await (await fetch("packs/index.json")).json();
    const escolhido = new URLSearchParams(location.search).get("pack") || idx.padrao;
    const info = idx.packs.find((p) => p.id === escolhido) || idx.packs[0];
    P = await carregaPack(info.caminho);
    S = criaStore(P.manifesto.id);
    document.title = "Yūdai Cards · " + P.manifesto.nome;
    window.YC = { P, S, N }; // para testes e depuração
    vai();
    N.iniciar(S); // carrega o Firebase só se houver configuração; o app já está na tela
  } catch (e) { $app.innerHTML = '<div class="caixa erro">Não consegui abrir o app: ' + esc(e.message) + "</div>"; }
})();
