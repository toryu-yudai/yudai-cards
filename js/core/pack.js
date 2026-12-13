// Carrega um pack de conteúdo (packs/<id>/pack.json) e normaliza os cards pelo mapeamento "campos".
export async function carregaPack(base) {
  const pega = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error("Falta " + base + f); return r.json(); };
  const manifesto = await pega("pack.json");
  const a = manifesto.arquivos || {};
  const [cardsBrutos, frases, kanji] = await Promise.all([
    a.cards ? pega(a.cards) : [],
    a.frases && manifesto.modos.conversacao ? pega(a.frases) : { frases: [] },
    a.kanji && manifesto.modos.kanji ? pega(a.kanji) : { kanji: [] },
  ]);
  const cards = (Array.isArray(cardsBrutos) ? cardsBrutos : cardsBrutos.cards || []).map((c, i) => normaliza(c, manifesto.campos, i));
  return { manifesto, cards, frases: frases.frases || [], kanji: kanji.kanji || [], fonteKanji: kanji.fonte || "" };
}
export function normaliza(c, campos, i) {
  const v = (k) => { const f = campos[k]; if (!f) return ""; return (Array.isArray(f) ? f.map((x) => c[x]).filter(Boolean).join(" · ") : c[f]) || ""; };
  return { id: String(v("id") || "c" + i), grupo: v("grupo") || "Geral", frente: v("frente"), leitura: v("leitura"), romaji: v("romaji"), traducao: v("traducao"), extra: v("extra") };
}
