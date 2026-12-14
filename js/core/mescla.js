// Junta dois progressos do mesmo pack (o deste aparelho e o da nuvem) sem perder nada.
// Função pura: não depende do navegador, é usada pela sincronização e testada em testes/mescla.test.mjs.
//
// REGRA (também descrita no README):
//  1. "Zerar progresso" grava zeradoEm. Vale o zeradoEm mais recente dos dois lados, e todo registro
//     mais antigo que ele (ou sem data) é descartado dos DOIS lados. Assim o zerar não "volta" da nuvem.
//  2. Cards e kanji (registro { e, eAntes, m, mEm, r, v, ult, t }):
//     - contadores só crescem, então e (não decorei), r (acertos no Reforço) e v (vistas) ficam com o MAIOR valor;
//     - o estado (decorado ou não, eAntes, mEm) vem do registro mexido por último (t = data da última mudança);
//     - registros antigos, sem t: vence o que tem mais atividade (v + e + r); empatou, vence o decorado
//       (o estado mais avançado); um registro com t sempre vence um sem t.
//  3. Conversação ({ ok, ver }): o maior valor de cada contador.
//  4. Cards criados na Conversação (extras): união pelos ids.
//  5. Grupos escolhidos no Estudo: os do lado salvo por último (atualizado).
const vazio = () => ({ versao: 1, cards: {}, kanji: {}, conversa: {}, extras: [], grupos: null, atualizado: 0 });
const num = (x) => (typeof x === "number" && isFinite(x) ? x : 0);
const atividade = (r) => num(r.v) + num(r.e) + num(r.r);

export function mesclaRegistro(a, b) {
  if (!a && !b) return a;
  if (!a) a = b; if (!b) b = a; // um lado só: passa pela mesma normalização (resultado estável)
  let ganha;
  const ta = num(a.t), tb = num(b.t);
  if (ta || tb) ganha = ta >= tb ? a : b;
  else if (atividade(a) !== atividade(b)) ganha = atividade(a) > atividade(b) ? a : b;
  else ganha = a.m || !b.m ? a : b;
  const out = { ...ganha, e: Math.max(num(a.e), num(b.e)), r: Math.max(num(a.r), num(b.r)), v: Math.max(num(a.v), num(b.v)) };
  const ult = Math.max(num(a.ult), num(b.ult)); if (ult) out.ult = ult;
  const t = Math.max(ta, tb); if (t) out.t = t;
  return out;
}

function filtra(mapa, corte, campoData) {
  const out = {};
  for (const [k, r] of Object.entries(mapa || {})) if (!corte || num(r && r[campoData]) > corte) out[k] = r;
  return out;
}

export function mesclaProgresso(local, remoto) {
  const A = Object.assign(vazio(), local || {}), B = Object.assign(vazio(), remoto || {});
  const corte = Math.max(num(A.zeradoEm), num(B.zeradoEm));
  const out = vazio();
  // começa pelos campos desconhecidos do lado mais recente (compatibilidade com versões futuras)
  Object.assign(out, num(A.atualizado) >= num(B.atualizado) ? { ...B, ...A } : { ...A, ...B });
  for (const tipo of ["cards", "kanji"]) {
    const a = filtra(A[tipo], corte, "t"), b = filtra(B[tipo], corte, "t"), m = {};
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) m[id] = mesclaRegistro(a[id], b[id]);
    out[tipo] = m;
  }
  const ca = filtra(A.conversa, corte, "t"), cb = filtra(B.conversa, corte, "t"), conv = {};
  for (const id of new Set([...Object.keys(ca), ...Object.keys(cb)])) {
    const x = ca[id] || {}, y = cb[id] || {};
    conv[id] = { ok: Math.max(num(x.ok), num(y.ok)), ver: Math.max(num(x.ver), num(y.ver)) };
    const t = Math.max(num(x.t), num(y.t)); if (t) conv[id].t = t;
  }
  out.conversa = conv;
  const extras = [], vistos = new Set();
  for (const x of [...(A.extras || []), ...(B.extras || [])]) {
    if (!x || vistos.has(x.id) || (corte && num(x.em) <= corte)) continue;
    vistos.add(x.id); extras.push(x);
  }
  out.extras = extras;
  const recente = num(A.atualizado) >= num(B.atualizado) ? A : B;
  out.grupos = recente.grupos ?? null;
  if (recente.gruposConhecidos) out.gruposConhecidos = recente.gruposConhecidos; else delete out.gruposConhecidos;
  out.atualizado = Math.max(num(A.atualizado), num(B.atualizado));
  if (corte) out.zeradoEm = corte; else delete out.zeradoEm;
  out.versao = 1;
  return out;
}

// Comparação estável (ordem das chaves não importa), para saber se algo mudou.
export function igual(a, b) { return estavel(a) === estavel(b); }
function estavel(x) {
  if (Array.isArray(x)) return "[" + x.map(estavel).join(",") + "]";
  if (x && typeof x === "object") return "{" + Object.keys(x).sort().map((k) => JSON.stringify(k) + ":" + estavel(x[k])).join(",") + "}";
  return JSON.stringify(x === undefined ? null : x);
}
