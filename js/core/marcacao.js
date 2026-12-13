// Texto marcado: "[[kana|漢字]]" mostra o kanji só quando TODOS os kanji da marcação já foram decorados.
const RE = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;
const EH_KANJI = /[\u3400-\u9fff]/;
export function semMarcas(texto, modo = "kana") {
  return String(texto || "").replace(RE, (_, kana, kanji) => (modo === "kanji" ? kanji : kana));
}
export function renderiza(texto, decorados) {
  return String(texto || "").replace(RE, (_, kana, kanji) => {
    const todos = [...kanji].filter((c) => EH_KANJI.test(c)).every((c) => decorados.has(c));
    return todos ? kanji : kana;
  });
}
export function kanjisDe(texto) {
  const s = new Set();
  String(texto || "").replace(RE, (_, k, kanji) => { for (const c of kanji) if (EH_KANJI.test(c)) s.add(c); return ""; });
  return s;
}
