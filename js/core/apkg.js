// Importa .apkg do Anki no navegador: zip (JSZip) com SQLite (sql.js).
// Ordem de preferência: collection.anki21b (zstd, Anki 2.1.50+) > collection.anki21 > collection.anki2.
let sqlPromise = null;
function carregaScript(src) {
  return new Promise((ok, erro) => { if (document.querySelector('script[src="' + src + '"]')) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => erro(new Error("Não consegui carregar " + src)); document.head.appendChild(s); });
}
async function libs() {
  await Promise.all([carregaScript("vendor/jszip.min.js"), carregaScript("vendor/sql-wasm.js"), carregaScript("vendor/fzstd.js")]);
  sqlPromise ||= window.initSqlJs({ locateFile: (f) => "vendor/" + f });
  return { JSZip: window.JSZip, SQL: await sqlPromise, fzstd: window.fzstd };
}
const limpaHtml = (s) => { const d = document.createElement("div"); d.innerHTML = String(s || "").replace(/<br\s*\/?>/gi, " ").replace(/\[sound:[^\]]*\]/g, ""); return (d.textContent || "").replace(/\s+/g, " ").trim(); };
export async function lerApkg(arquivo) {
  const { JSZip, SQL, fzstd } = await libs();
  let zip;
  try { zip = await JSZip.loadAsync(arquivo); } catch { throw new Error("Esse arquivo não é um .apkg válido (não abriu como zip)."); }
  let bytes = null, formato = "";
  if (zip.file("collection.anki21b")) {
    const comp = await zip.file("collection.anki21b").async("uint8array");
    try { bytes = fzstd.decompress(comp); formato = "anki21b (zstd)"; }
    catch (e) { throw new Error("Esse .apkg usa o formato novo do Anki (anki21b) e não consegui descompactar. No Anki, exporte marcando 'Suporte a versões antigas do Anki' e tente de novo."); }
  } else if (zip.file("collection.anki21")) { bytes = await zip.file("collection.anki21").async("uint8array"); formato = "anki21"; }
  else if (zip.file("collection.anki2")) { bytes = await zip.file("collection.anki2").async("uint8array"); formato = "anki2"; }
  else throw new Error("Não achei a coleção dentro do .apkg (collection.anki2 / anki21 / anki21b).");
  let db;
  try { db = new SQL.Database(bytes); } catch { throw new Error("Não consegui ler o banco de dados do .apkg."); }
  try {
    const q = (sql) => { const r = db.exec(sql); return r[0] ? r[0].values.map((v) => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; };
    const tipos = {};
    const temTabela = (n) => q("SELECT name FROM sqlite_master WHERE type='table' AND name='" + n + "'").length > 0;
    if (temTabela("notetypes") && temTabela("fields")) {
      for (const t of q("SELECT id, name FROM notetypes")) tipos[t.id] = { id: String(t.id), nome: t.name, campos: [] };
      for (const c of q("SELECT ntid, ord, name FROM fields ORDER BY ntid, ord")) tipos[c.ntid]?.campos.push(c.name);
    } else {
      const col = q("SELECT models FROM col")[0];
      const modelos = col && col.models ? JSON.parse(col.models) : {};
      for (const [id, m] of Object.entries(modelos)) tipos[id] = { id: String(id), nome: m.name, campos: (m.flds || []).sort((a, b) => a.ord - b.ord).map((x) => x.name) };
    }
    const notas = q("SELECT id, guid, mid, flds FROM notes").map((n) => ({ id: String(n.id), guid: n.guid, tipo: String(n.mid), campos: String(n.flds).split("\x1f").map(limpaHtml) }));
    if (!notas.length) throw new Error("O .apkg não tem nenhuma nota.");
    if (notas.length === 1 && /update|atualiz/i.test(notas[0].campos.join(" "))) throw new Error("Esse .apkg só tem o aviso 'atualize o Anki'. Exporte de novo marcando 'Suporte a versões antigas do Anki'.");
    const porTipo = {};
    for (const n of notas) (porTipo[n.tipo] ||= []).push(n);
    const lista = Object.entries(porTipo).map(([id, ns]) => ({ ...(tipos[id] || { id, nome: "Tipo " + id, campos: ns[0].campos.map((_, i) => "Campo " + (i + 1)) }), notas: ns }));
    return { formato, tipos: lista.sort((a, b) => b.notas.length - a.notas.length), total: notas.length };
  } finally { db.close(); }
}
// Adivinha o mapeamento pelos nomes dos campos (o usuário pode trocar na tela).
export function adivinha(campos) {
  const acha = (re, usados) => campos.findIndex((c, i) => re.test(c) && !usados.includes(i));
  const u = [];
  const pega = (re) => { const i = acha(re, u); if (i >= 0) u.push(i); return i; };
  const m = {};
  m.frente = pega(/^(frente|front|expression|express|kanji|palavra|word|vocab|termo|pergunta|question)/i);
  m.romaji = pega(/romaji|romanization|roman/i);
  m.leitura = pega(/leitura|reading|kana|furigana|pron|hiragana/i);
  m.traducao = pega(/portug|tradu|meaning|signific|english|ingl|back|verso|resposta|answer|defin/i);
  m.extra = pega(/exemplo|example|sentence|frase|nota|notes/i);
  if (m.frente < 0) m.frente = campos.findIndex((_, i) => !u.includes(i));
  if (m.frente >= 0 && !u.includes(m.frente)) u.push(m.frente);
  if (m.traducao < 0) m.traducao = campos.findIndex((_, i) => !u.includes(i));
  return m;
}
