/* Botão "📲 Instalar app" (PWA), mesma lógica do Quizzble.
   Aparece SEMPRE no celular (Android/iPhone), menos quando já está aberto como app.
   Com beforeinstallprompt (Chrome), o toque abre o aviso do navegador; senão mostra o passo a passo. */
(function () {
  "use strict";
  var evento = null, instalado = false, dicaAberta = false;
  var ua = navigator.userAgent || "";
  var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var samsung = /SamsungBrowser\//i.test(ua);
  var firefox = /Firefox\/|FxiOS/i.test(ua);
  var android = /Android/i.test(ua);
  var movel = ios || android || /Mobile/i.test(ua) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900);
  function standalone() { try { return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; } catch (e) { return false; } }
  function textoDica() {
    if (ios) return "No iPhone: toque em Compartilhar (o quadrado com a seta ↑) e depois em Adicionar à Tela de Início.";
    if (samsung) return "No Samsung Internet: toque no menu ≡ (embaixo, à direita), depois em Adicionar página a e em Tela inicial.";
    if (firefox) return "No Firefox: toque nos ⋮ e em 'Instalar' (ou 'Adicionar à tela inicial').";
    if (android) return "No Chrome: toque nos ⋮ (canto de cima, à direita) e depois em Instalar app ou Adicionar à tela inicial.";
    return "No computador: clique no ícone de instalar na barra de endereço ou no menu ⋮ → Transmitir, salvar e compartilhar → Instalar página como app.";
  }
  function pode() { return !instalado && !standalone() && (!!evento || movel); }
  function atualiza() {
    var ver = pode();
    document.querySelectorAll("[data-instalar-dica]").forEach(function (d) { d.textContent = textoDica(); d.classList.toggle("oculto", !(ver && dicaAberta)); });
    document.querySelectorAll("[data-instalar-bloco]").forEach(function (b) { b.classList.toggle("oculto", !ver); });
  }
  window.LAB_INSTALAR = { atualiza: atualiza, pode: pode };
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); evento = e; atualiza(); });
  window.addEventListener("appinstalled", function () { instalado = true; evento = null; dicaAberta = false; atualiza(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-instalar]");
    if (!b) return;
    e.preventDefault();
    if (evento) { var ev = evento; evento = null; ev.prompt(); (ev.userChoice || Promise.resolve()).then(function (r) { if (r && r.outcome === "accepted") instalado = true; atualiza(); }, function () {}); }
    else dicaAberta = !dicaAberta;
    atualiza();
  });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); });
  }
})();
