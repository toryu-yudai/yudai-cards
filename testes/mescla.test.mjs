// Testes da regra de junção do progresso (node testes/mescla.test.mjs)
import { mesclaProgresso, mesclaRegistro, igual } from "../js/core/mescla.js";
let falhas = 0; const ok = (n, c, d = "") => { console.log(c ? "✅" : "❌", n, d); if (!c) falhas++; };
const base = (x) => ({ versao: 1, cards: {}, kanji: {}, conversa: {}, extras: [], grupos: null, atualizado: 0, ...x });

// cards diferentes nos dois lados: fica tudo
let m = mesclaProgresso(base({ cards: { a: { e: 1, m: true, v: 2, t: 10 } } }), base({ cards: { b: { e: 0, m: true, v: 1, t: 5 } } }));
ok("união de cards", m.cards.a && m.cards.b);
// mesmo card: estado do mais recente, contadores no máximo
m = mesclaProgresso(base({ cards: { a: { e: 3, m: false, v: 4, r: 0, eAntes: null, t: 200 } } }), base({ cards: { a: { e: 1, m: true, eAntes: 1, v: 2, r: 5, t: 100 } } }));
ok("estado do mais recente (t)", m.cards.a.m === false && m.cards.a.t === 200);
ok("contadores no máximo", m.cards.a.e === 3 && m.cards.a.r === 5 && m.cards.a.v === 4);
// sem t: mais atividade vence; empate → decorado
ok("legado: mais atividade vence", mesclaRegistro({ e: 0, v: 1, m: true }, { e: 3, v: 3, m: false }).m === false);
ok("legado: empate → decorado", mesclaRegistro({ e: 1, v: 1, m: false }, { e: 1, v: 1, m: true }).m === true);
ok("com t vence sem t", mesclaRegistro({ e: 9, v: 9, m: true }, { e: 0, v: 1, m: false, t: 5 }).m === false);
// conversa e extras
m = mesclaProgresso(base({ conversa: { f1: { ok: 2, ver: 0 } }, extras: [{ id: "x" }] }), base({ conversa: { f1: { ok: 1, ver: 4 } }, extras: [{ id: "x" }, { id: "y" }] }));
ok("conversa: máximo de cada contador", m.conversa.f1.ok === 2 && m.conversa.f1.ver === 4);
ok("extras: união sem repetir", m.extras.map((x) => x.id).join() === "x,y");
// grupos do lado mais recente
m = mesclaProgresso(base({ grupos: ["A"], atualizado: 5 }), base({ grupos: ["B"], atualizado: 9 }));
ok("grupos do lado salvo por último", m.grupos[0] === "B" && m.atualizado === 9);
// zerar vale dos dois lados
m = mesclaProgresso(base({ zeradoEm: 1000, atualizado: 1000, cards: { n: { m: true, v: 1, t: 1500 } } }), base({ atualizado: 900, cards: { a: { m: true, v: 5, t: 800 }, b: { m: true, v: 1 } }, extras: [{ id: "x", em: 700 }] }));
ok("zerar descarta registros antigos da nuvem", !m.cards.a && !m.cards.b && m.cards.n && m.extras.length === 0 && m.zeradoEm === 1000);
// propriedades: idempotente e comutativa no conteúdo
const L = base({ cards: { a: { e: 2, m: true, v: 3, t: 50 }, c: { e: 1, v: 1, m: false } }, atualizado: 50 });
const R = base({ cards: { a: { e: 1, m: false, v: 1, t: 40 }, b: { e: 0, v: 1, m: true, t: 30 } }, atualizado: 40 });
const LR = mesclaProgresso(L, R);
ok("idempotente", igual(mesclaProgresso(LR, R), LR) && igual(mesclaProgresso(LR, LR), LR));
ok("comutativa", igual(LR, mesclaProgresso(R, L)));
const so = mesclaProgresso(L, null);
ok("nuvem vazia não perde nada", Object.keys(L.cards).every((k) => so.cards[k] && so.cards[k].m === L.cards[k].m && so.cards[k].e === L.cards[k].e));
console.log(falhas ? falhas + " falha(s)" : "tudo ok"); process.exit(falhas ? 1 : 0);
