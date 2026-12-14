// Firebase de mentira para os testes (servido no lugar do CDN gstatic pelo Playwright).
export function initializeApp(cfg) { window.__mockfbConfig = cfg; return { name: "[DEFAULT]", options: cfg }; }
