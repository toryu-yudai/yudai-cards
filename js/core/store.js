// Progresso por pack no localStorage (chave yc:<pack>:progresso). Formato documentado no README.
// Cada registro guarda t = data da última mudança (usado para juntar com a nuvem, veja core/mescla.js).
const vazio = () => ({ versao: 1, cards: {}, kanji: {}, conversa: {}, extras: [], grupos: null, atualizado: 0 });
export function criaStore(packId) {
  const chave = "yc:" + packId + ":progresso";
  const chaveBaralhos = "yc:" + packId + ":baralhos";
  const ouvintes = new Set();
  let p;
  try { p = Object.assign(vazio(), JSON.parse(localStorage.getItem(chave) || "{}")); } catch { p = vazio(); }
  const grava = () => { try { localStorage.setItem(chave, JSON.stringify(p)); } catch (e) { console.warn(e); } };
  const salva = () => { p.atualizado = Date.now(); grava(); for (const f of ouvintes) { try { f(); } catch (e) { console.warn(e); } } };
  const reg = (tipo, id) => (p[tipo][id] ||= { e: 0, eAntes: null, m: false, mEm: 0, r: 0, v: 0 });
  const marca = (r) => { r.t = Date.now(); return r; };
  return {
    packId,
    get dados() { return p; },
    salva,
    reg,
    // avisa a sincronização a cada mudança salva pelo usuário
    aoSalvar(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
    // troca o progresso pelo resultado da junção com a nuvem (não dispara aoSalvar)
    substitui(novo) { p = Object.assign(vazio(), novo); grava(); },
    // "não decorei": soma um erro (conta para a prioridade do Reforço)
    errou(tipo, id) { const r = marca(reg(tipo, id)); r.e++; r.v++; salva(); },
    // "decorei": guarda quantos "não decorei" o card levou até ser decorado
    decorou(tipo, id) { const r = marca(reg(tipo, id)); r.m = true; r.mEm = Date.now(); r.eAntes = r.e; r.v++; salva(); },
    lembrou(tipo, id) { const r = marca(reg(tipo, id)); r.r++; r.v++; r.ult = Date.now(); salva(); },
    // Reforço → "esqueci": volta para o Estudo, e o erro continua contando
    voltaEstudo(tipo, id) { const r = marca(reg(tipo, id)); r.m = false; r.e++; r.eAntes = null; salva(); },
    conversa(id, campo) { const c = (p.conversa[id] ||= { ok: 0, ver: 0 }); c[campo]++; c.t = Date.now(); salva(); },
    decoradosKanji() { return new Set(Object.entries(p.kanji).filter(([, r]) => r.m).map(([k]) => k)); },
    exporta() { return JSON.stringify({ app: "yudai-cards", pack: packId, exportadoEm: new Date().toISOString(), progresso: p, baralhos: this.baralhos() }, null, 2); },
    importa(txt) {
      const j = JSON.parse(txt);
      if (j.app !== "yudai-cards" || !j.progresso) throw new Error("Esse arquivo não é um backup do Yūdai Cards.");
      if (j.pack !== packId) throw new Error("Esse backup é do pack '" + j.pack + "', não deste.");
      p = Object.assign(vazio(), j.progresso); salva();
      if (Array.isArray(j.baralhos)) this.salvaBaralhos(j.baralhos);
    },
    // zeradoEm faz o "zerar" valer também na nuvem (os registros mais antigos são descartados ao juntar)
    zera() { p = vazio(); p.zeradoEm = Date.now(); salva(); },
    baralhos() { try { return JSON.parse(localStorage.getItem(chaveBaralhos) || "[]"); } catch { return []; } },
    salvaBaralhos(lista) { localStorage.setItem(chaveBaralhos, JSON.stringify(lista)); },
  };
}
