#!/usr/bin/env node
// Confere um pack: arquivos existem, ids únicos, marcações [[kana|kanji]] bem formadas.
// Uso: node tools/validar-pack.mjs packs/japones
import fs from "node:fs"; import path from "node:path";
const dir = process.argv[2] || "packs/japones"; const ler = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
const m = ler("pack.json"); const erros = [];
for (const k of ["id", "nome", "modos", "campos", "arquivos"]) if (!m[k]) erros.push("pack.json sem " + k);
const cards = m.arquivos.cards ? ler(m.arquivos.cards) : [];
const ids = new Set(); for (const c of cards) { const id = c[m.campos.id]; if (ids.has(id)) erros.push("id repetido " + id); ids.add(id); if (!c[m.campos.frente]) erros.push("card sem frente " + id); }
let nf = 0, nk = 0;
if (m.modos.conversacao) { const { frases } = ler(m.arquivos.frases); nf = frases.length;
  for (const f of frases) { for (const t of [f.pergunta, ...f.respostas]) { if (!t.jp || !t.romaji || !t.pt) erros.push("frase incompleta " + f.id); if ((t.jp.match(/\[\[/g) || []).length !== (t.jp.match(/\[\[[^|\]]+\|[^\]]+\]\]/g) || []).length) erros.push("marcação quebrada " + f.id); }
    for (const c of f.cards || []) if (!ids.has(c)) erros.push("frase " + f.id + " cita card inexistente " + c); } }
if (m.modos.kanji) { const { kanji } = ler(m.arquivos.kanji); nk = kanji.length; for (const k of kanji) if (!k.kanji || !k.pt) erros.push("kanji incompleto " + k.id); }
console.log(m.nome + ": " + cards.length + " cards, " + nf + " frases, " + nk + " kanji");
if (erros.length) { console.error(erros.join("\n")); process.exit(1); } else console.log("OK");
