// Telas da conta: Entrar, Ativar conta (idade + política + responsável), Minha conta. Texto em português, tom amigável.
import { mensagemErro } from "../core/nuvem.js";

const POL = "privacidade.html";
const linkPol = (txt = "Política de Privacidade") => '<a href="' + POL + '" target="_blank" rel="noopener">' + txt + "</a>";

export function textoSync(N) {
  const s = N.sync;
  if (N.fase === "carregando") return "⏳ Conectando…";
  if (N.fase === "indisponivel") return "📴 Sem conexão com a nuvem agora";
  if (N.fase !== "ativa") return "";
  if (s.estado === "sincronizando") return "🔄 Sincronizando…";
  if (s.estado === "pendente") return "🕓 Salvando na nuvem…";
  if (s.estado === "offline") return "📴 Sem internet · salvo neste aparelho";
  if (s.estado === "erro") return "⚠️ Não consegui sincronizar · salvo neste aparelho";
  if (s.estado === "ok") return "☁️ Sincronizado " + new Date(s.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return "☁️ Conectado";
}

// Bloco da tela inicial
export function blocoHome(N, esc) {
  if (!N.ativa) return '<p class="nuvem-breve" id="nuvemBreve">☁️ Em breve: entrar para salvar seu progresso em qualquer aparelho</p>';
  if (N.fase === "indisponivel") return '<p class="nuvem-breve">📴 Sem internet: seu progresso continua salvo neste aparelho</p>';
  if (N.fase === "ativa") return '<button class="nuvem-bloco" data-ir="conta" id="btConta"><span class="ic">☁️</span><span><b>' + esc(N.usuario.email || "Minha conta") + '</b><small data-sync>' + esc(textoSync(N)) + "</small></span><span class=\"seta\">›</span></button>";
  if (N.fase === "ativar" || N.fase === "reaceitar") return '<button class="nuvem-bloco aviso" data-ir="boasvindas" id="btAtivar"><span class="ic">🐉</span><span><b>Falta só um passo para ativar sua conta</b><small>Toque para terminar</small></span><span class="seta">›</span></button>';
  if (N.fase === "carregando") return '<p class="nuvem-breve">⏳ Conectando à sua conta…</p>';
  return '<button class="nuvem-bloco" data-ir="entrar" id="btEntrar"><span class="ic">☁️</span><span><b>Entrar para salvar seu progresso em qualquer aparelho</b><small>Opcional · com Google ou e-mail</small></span><span class="seta">›</span></button>';
}

// ---------- Entrar ----------
export function telaEntrar(ctx) {
  const { $app, topo, N } = ctx;
  if (N.fase === "ativa") { location.hash = "#/conta"; return; }
  $app.innerHTML = topo("Entrar") +
    '<div class="caixa conta">' +
    '<p>Entre para guardar seu progresso na nuvem e continuar de onde parou em <b>qualquer aparelho</b>.</p>' +
    '<p class="info" style="padding:0">É opcional: sem conta, tudo continua funcionando e fica salvo só neste aparelho.</p>' +
    '<button class="bt google" id="btGoogle"><span class="g">G</span> Entrar com Google</button>' +
    '<div class="ou"><span>ou com e-mail</span></div>' +
    '<label for="email">E-mail</label><input type="email" id="email" autocomplete="email" inputmode="email" placeholder="voce@exemplo.com">' +
    '<label for="senha">Senha</label><input type="password" id="senha" autocomplete="current-password" placeholder="pelo menos 6 caracteres">' +
    '<div class="linha" style="padding:10px 0 0"><button class="bt pri" id="btEntrarEmail" style="flex:1">Entrar</button><button class="bt" id="btCriar" style="flex:1">Criar conta</button></div>' +
    '<p style="margin:10px 0 0"><button class="link" id="btEsqueci">Esqueci minha senha</button></p>' +
    '<p id="msgEntrar" class="info" aria-live="polite" style="padding:6px 0 0"></p>' +
    '</div>' +
    '<p class="nota">Ao criar a conta, vamos pedir para você confirmar sua idade e aceitar a ' + linkPol() + '. Seus dados são usados só para fazer o app funcionar: sem anúncios e sem venda de dados.</p>';
  const msg = (t, tipo = "erro") => { const m = document.getElementById("msgEntrar"); m.className = "info " + tipo; m.textContent = t; };
  const val = () => [document.getElementById("email").value.trim(), document.getElementById("senha").value];
  const ocupado = (sim) => document.querySelectorAll(".conta .bt").forEach((b) => (b.disabled = sim));
  const tenta = async (fn) => { ocupado(true); msg("", "info"); try { await fn(); ctx.acabouDeEntrar = true; msg("Conectando…", "info"); } catch (e) { const t = mensagemErro(e); if (t) msg(t); } finally { ocupado(false); } };
  document.getElementById("btGoogle").onclick = () => tenta(() => N.entrarGoogle());
  document.getElementById("btEntrarEmail").onclick = () => { const [e, s] = val(); if (!e || !s) return msg("Digite seu e-mail e sua senha."); tenta(() => N.entrarEmail(e, s)); };
  document.getElementById("btCriar").onclick = () => { const [e, s] = val(); if (!e || !s) return msg("Digite um e-mail e escolha uma senha para criar a conta."); if (s.length < 6) return msg("A senha precisa ter pelo menos 6 caracteres."); tenta(() => N.criarContaEmail(e, s)); };
  document.getElementById("btEsqueci").onclick = async () => {
    const [e] = val(); if (!e) return msg("Digite seu e-mail acima e toque de novo em “Esqueci minha senha”.");
    try { await N.redefinirSenha(e); msg("Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova. Confira também o spam.", "sucesso"); } catch (err) { msg(mensagemErro(err)); }
  };
}

// ---------- Ativar conta: idade, responsável (menores) e política ----------
export function telaBoasVindas(ctx, etapa = "idade") {
  const { $app, topo, N, esc, toast } = ctx;
  if (N.fase === "ativa") { location.hash = ""; return; }
  if (N.fase !== "ativar" && N.fase !== "reaceitar") { location.hash = "#/entrar"; return; }
  const cxPol = '<label class="check"><input type="checkbox" id="ckPol"> <span>Li e aceito a ' + linkPol() + "</span></label>";
  const cancelar = '<button class="bt sutil" id="btCancelar">Cancelar e continuar sem conta</button>';
  if (N.fase === "reaceitar") {
    $app.innerHTML = topo("Política atualizada") + '<div class="caixa conta"><p>Atualizamos a nossa ' + linkPol() + ' (versão ' + esc(N.politica.versao) + ", de " + esc(N.politica.data) + '). Para continuar sincronizando, dá uma lida e confirme:</p>' + cxPol +
      '<button class="bt pri largo" id="btAtivarConta" disabled>Continuar</button><p id="msgAt" class="info" style="padding:6px 0 0"></p></div><div class="linha">' + '<button class="bt sutil" id="btSairR">Sair da conta</button></div>';
    const ck = document.getElementById("ckPol"), bt = document.getElementById("btAtivarConta");
    ck.onchange = () => (bt.disabled = !ck.checked);
    bt.onclick = async () => { bt.disabled = true; try { await N.reaceitar(); toast("Tudo certo! ☁️"); location.hash = ""; } catch (e) { document.getElementById("msgAt").textContent = mensagemErro(e); bt.disabled = false; } };
    document.getElementById("btSairR").onclick = async () => { await N.sair(); location.hash = ""; };
    return;
  }
  const email = N.usuario && N.usuario.email ? '<p class="info" style="padding:0">Conta: <b>' + esc(N.usuario.email) + "</b></p>" : "";
  if (etapa === "idade") {
    $app.innerHTML = topo("Só mais um passo 🐉") + '<div class="caixa conta">' + email +
      '<h2 class="pergunta">Você tem 18 anos ou mais?</h2>' +
      '<p class="info" style="padding:0">A gente pergunta porque a lei brasileira (LGPD) tem um cuidado especial com quem tem menos de 18.</p>' +
      '<div class="escolhas"><button class="bt pri" id="btMaior">Sim, tenho 18 ou mais</button><button class="bt" id="btMenor">Não, tenho menos de 18</button></div></div>' +
      '<div class="linha">' + cancelar + "</div>";
    document.getElementById("btMaior").onclick = () => telaBoasVindas(ctx, "maior");
    document.getElementById("btMenor").onclick = () => telaBoasVindas(ctx, "menor");
  } else if (etapa === "maior") {
    $app.innerHTML = topo("Ativar sua conta") + '<div class="caixa conta">' + email +
      '<p>Perfeito! Seu progresso vai ficar salvo na nuvem e sincronizado entre seus aparelhos.</p>' +
      '<p class="info" style="padding:0">Guardamos só o seu e-mail de login e o seu progresso de estudo. Ninguém além de você (e do administrador do app, para manter tudo funcionando) tem acesso.</p>' +
      cxPol + '<button class="bt pri largo" id="btAtivarConta" disabled>Ativar minha conta</button><p id="msgAt" class="info erro" style="padding:6px 0 0"></p></div>' +
      '<div class="linha"><button class="bt sutil" id="btVoltaIdade">← Voltar</button>' + cancelar + "</div>";
  } else if (etapa === "menor") {
    $app.innerHTML = topo("Ativar sua conta") + '<div class="caixa conta menor">' + email +
      '<p class="acolhe">Que bom ter você aqui! 💛</p>' +
      '<p>Como você tem menos de 18 anos, para criar uma conta é importante que <b>seu pai, sua mãe ou seu responsável</b> saiba e autorize. É a lei (LGPD) cuidando de você, e é rapidinho:</p>' +
      '<label class="check"><input type="checkbox" id="ckResp"> <span>Meu pai, mãe ou responsável sabe e autorizou que eu use o Yūdai Cards com conta</span></label>' +
      '<label for="nomeResp" class="rotulo">Nome de identificação do seu responsável</label>' +
      '<input type="text" id="nomeResp" maxlength="80" autocomplete="off" placeholder="Ex.: Ana, Tio Beto">' +
      '<p class="ajuda">Não precisa ser o nome completo: o primeiro nome ou o jeito que você chama essa pessoa já serve. 🔒 Nenhum outro usuário vai ver esse nome. Ele fica guardado só de forma privada, caso a gente precise confirmar a autorização.</p>' +
      cxPol + '<button class="bt pri largo" id="btAtivarConta" disabled>Ativar minha conta</button><p id="msgAt" class="info erro" style="padding:6px 0 0"></p>' +
      '<p style="margin:8px 0 0;text-align:center"><button class="link" id="btSemAut">Ainda não tenho a autorização</button></p></div>' +
      '<div class="linha"><button class="bt sutil" id="btVoltaIdade">← Voltar</button></div>';
  } else if (etapa === "sem-autorizacao") {
    $app.innerHTML = topo("Tudo bem! 😊") + '<div class="caixa conta"><p>Sem a autorização do seu responsável, a conta não é criada (e não guardamos nada dela).</p>' +
      '<p>Você pode continuar usando o Yūdai Cards normalmente <b>sem conta</b>: seu progresso fica salvo neste aparelho. Quando seu responsável autorizar, é só voltar e entrar de novo. 🐉</p>' +
      '<button class="bt pri largo" id="btSemConta">Continuar sem conta</button></div>';
    document.getElementById("btSemConta").onclick = () => { location.hash = ""; };
    return;
  }
  if (etapa === "maior" || etapa === "menor") {
    const bt = document.getElementById("btAtivarConta"), ckP = document.getElementById("ckPol");
    const ckR = document.getElementById("ckResp"), nome = document.getElementById("nomeResp");
    const confere = () => { bt.disabled = !(ckP.checked && (etapa === "maior" || (ckR.checked && nome.value.trim().length >= 2))); };
    [ckP, ckR, nome].forEach((el) => el && (el.oninput = el.onchange = confere));
    bt.onclick = async () => {
      bt.disabled = true; const m = document.getElementById("msgAt"); m.textContent = "";
      try {
        await N.ativar({ maior: etapa === "maior", nomeResponsavel: nome && nome.value, autorizado: ckR && ckR.checked });
        toast("Conta ativada! Seu progresso agora fica salvo na nuvem ☁️"); location.hash = "";
      } catch (e) { m.textContent = mensagemErro(e); confere(); }
    };
    document.getElementById("btVoltaIdade").onclick = () => telaBoasVindas(ctx, "idade");
    const sa = document.getElementById("btSemAut");
    if (sa) sa.onclick = async () => { sa.disabled = true; await N.desistir(); telaBoasVindas({ ...ctx, N: { ...N, fase: "ativar" } }, "sem-autorizacao"); };
  }
  const c = document.getElementById("btCancelar");
  if (c) c.onclick = async () => { c.disabled = true; await N.desistir(); toast("Tudo certo! Seu progresso continua neste aparelho."); location.hash = ""; };
}

// ---------- Minha conta ----------
export function telaConta(ctx) {
  const { $app, topo, N, esc, toast } = ctx;
  if (N.fase !== "ativa") { location.hash = N.fase === "ativar" || N.fase === "reaceitar" ? "#/boasvindas" : N.ativa && N.fase === "sem-conta" ? "#/entrar" : ""; return; }
  const prov = N.usuario.provedor === "google.com" ? "Google" : "E-mail e senha";
  $app.innerHTML = topo("Minha conta") +
    '<div class="caixa conta"><div class="stat"><span>E-mail</span><b>' + esc(N.usuario.email) + '</b></div><div class="stat"><span>Entrou com</span><b>' + prov + "</b></div>" +
    '<div class="stat"><span>Sincronização</span><b data-sync>' + esc(textoSync(N)) + "</b></div>" +
    '<p class="info" style="padding:8px 0 0">Seu progresso é salvo neste aparelho e na nuvem, e se junta sozinho quando você abre o app em outro aparelho.</p>' +
    '<button class="bt largo" id="btSync">🔄 Sincronizar agora</button></div>' +
    '<div class="caixa conta"><b>Seus dados</b><p class="info" style="padding:4px 0 8px">Baixe uma cópia de tudo o que está guardado na nuvem sobre você (arquivo JSON).</p>' +
    '<button class="bt largo" id="btBaixar">⬇️ Baixar meus dados</button><p class="info" style="padding:8px 0 0">' + linkPol("Ler a Política de Privacidade") + "</p></div>" +
    '<div class="linha"><button class="bt largo" id="btSair">Sair</button></div>' +
    '<div class="caixa conta perigo"><b>Excluir minha conta</b><p class="info" style="padding:4px 0 8px">Apaga sua conta e todo o progresso salvo na nuvem, para sempre. O progresso deste aparelho continua aqui.</p>' +
    '<button class="bt no largo" id="btExcluir">Excluir minha conta</button><div id="confirmaExc"></div></div>';
  document.getElementById("btSync").onclick = () => N.sincronizarAgora();
  document.getElementById("btSair").onclick = async (e) => { e.target.disabled = true; try { await N.sair(); } catch {} toast("Você saiu. Seu progresso continua neste aparelho."); location.hash = ""; };
  document.getElementById("btBaixar").onclick = async (e) => {
    e.target.disabled = true;
    try {
      const d = await N.baixarDados();
      const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "yudai-cards-meus-dados-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (err) { toast(mensagemErro(err)); }
    e.target.disabled = false;
  };
  document.getElementById("btExcluir").onclick = () => {
    const precisaSenha = N.usuario.provedor !== "google.com";
    document.getElementById("confirmaExc").innerHTML = '<div class="confirma"><p><b>Tem certeza?</b> Isso não tem volta.</p>' +
      (precisaSenha ? '<label for="senhaExc">Para confirmar, digite sua senha</label><input type="password" id="senhaExc" autocomplete="current-password">' : '<p class="info" style="padding:0">Por segurança, o Google pode pedir para você confirmar a conta.</p>') +
      '<div class="linha" style="padding:8px 0 0"><button class="bt" id="btNaoExc" style="flex:1">Cancelar</button><button class="bt no" id="btSimExc" style="flex:1">Sim, excluir tudo</button></div><p id="msgExc" class="info erro" style="padding:6px 0 0"></p></div>';
    document.getElementById("btNaoExc").onclick = () => (document.getElementById("confirmaExc").innerHTML = "");
    document.getElementById("btSimExc").onclick = async (ev) => {
      const senha = precisaSenha ? document.getElementById("senhaExc").value : "";
      const m = document.getElementById("msgExc");
      if (precisaSenha && !senha) { m.textContent = "Digite sua senha para confirmar."; return; }
      ev.target.disabled = true; m.textContent = "";
      try { await N.excluirConta(senha); toast("Conta excluída. Seu progresso continua neste aparelho."); location.hash = ""; }
      catch (e) { m.textContent = mensagemErro(e); ev.target.disabled = false; }
    };
  };
}
