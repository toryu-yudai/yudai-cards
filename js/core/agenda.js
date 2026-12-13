// Ordem dos cards em cada modo (sem depender de conteúdo).
export function filaEstudo(cards, reg) {
  return cards.filter((c) => !reg(c.id)?.m);
}
// Reforço: só decorados; primeiro os que mais levaram "não decorei" antes de decorar,
// depois os menos revisados no Reforço e, no empate, os decorados há mais tempo.
export function filaReforco(cards, reg) {
  return cards.filter((c) => reg(c.id)?.m).sort((a, b) => {
    const ra = reg(a.id), rb = reg(b.id);
    return (rb.eAntes || 0) - (ra.eAntes || 0) || (ra.r || 0) - (rb.r || 0) || (ra.mEm || 0) - (rb.mEm || 0);
  });
}
// "não decorei": o card volta umas posições à frente na mesma sessão
export function reinsere(fila, card) {
  const pos = Math.min(fila.length, 3 + Math.floor(Math.random() * 3));
  fila.splice(pos, 0, card);
}
export function embaralha(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
