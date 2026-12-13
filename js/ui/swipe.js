// Carta arrastável (pointer events): direita = sim (verde), esquerda = não (vermelho).
export function arrastavel(el, { aoDireita, aoEsquerda, aoToque }) {
  let x0 = 0, y0 = 0, dx = 0, ativo = false, id = null, moveu = false;
  const dD = el.querySelector(".dica.d"), dE = el.querySelector(".dica.e");
  const pinta = () => {
    const w = el.offsetWidth || 300, f = Math.max(-1, Math.min(1, dx / (w * 0.35)));
    el.style.transform = "translateX(" + dx + "px) rotate(" + dx / 18 + "deg)";
    if (dD) dD.style.opacity = Math.max(0, f); if (dE) dE.style.opacity = Math.max(0, -f);
    el.style.boxShadow = f > 0.15 ? "0 0 0 3px rgba(47,191,113," + f + ")" : f < -0.15 ? "0 0 0 3px rgba(229,72,77," + -f + ")" : "";
  };
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button,a,input,select")) return;
    ativo = true; moveu = false; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0;
    el.setPointerCapture(id); el.style.transition = "none";
  });
  el.addEventListener("pointermove", (e) => {
    if (!ativo || e.pointerId !== id) return;
    dx = e.clientX - x0; if (Math.abs(dx) > 6 || Math.abs(e.clientY - y0) > 6) moveu = true; pinta();
  });
  const solta = (e) => {
    if (!ativo || e.pointerId !== id) return; ativo = false;
    const w = el.offsetWidth || 300;
    if (!moveu) { volta(); aoToque && aoToque(); return; }
    if (dx > w * 0.28) voa(1); else if (dx < -w * 0.28) voa(-1); else volta();
  };
  el.addEventListener("pointerup", solta); el.addEventListener("pointercancel", (e) => { ativo = false; volta(); });
  function volta() { el.style.transition = "transform .25s ease, box-shadow .25s"; dx = 0; pinta(); }
  function voa(lado) {
    el.style.transition = "transform .28s ease-in, opacity .28s";
    el.style.transform = "translateX(" + lado * 140 + "%) rotate(" + lado * 22 + "deg)"; el.style.opacity = "0";
    setTimeout(() => (lado > 0 ? aoDireita : aoEsquerda)(), 230);
  }
  return { voa, volta };
}
