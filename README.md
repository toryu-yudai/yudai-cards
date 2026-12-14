# Yūdai Cards 🐉

Flashcards que abrem no navegador e se instalam no celular como app (PWA). O primeiro pack é o de **japonês do 橙竜さま**, com 4 modos:

| Modo | Como funciona |
| --- | --- |
| 📖 **Estudo** | O card mostra a escrita. **Tradução** (ou um toque no card) revela a leitura, o romaji e o português. Arrastar para a **direita** marca *decorei*; para a **esquerda**, *não decorei* (o card volta algumas posições depois). Há botões para quem não quer arrastar e, no computador, as setas ← →. Cada "não decorei" é contado. |
| 🔁 **Reforço** | Só os cards já decorados. Os primeiros são os que levaram mais "não decorei" antes de serem decorados; depois vêm os menos revisados. **Direita** = *ainda sei*. **Esquerda** = *esqueci*: o card **volta para o Estudo** e o erro continua contando, então da próxima vez ele aparece ainda mais cedo no Reforço. |
| 💬 **Conversação** | Perguntas que se repetem para sempre (sem fim de rodada). **Direita** = *consegui responder*. **Esquerda** = mostra o romaji e a tradução da pergunta e as respostas possíveis (cada uma com romaji e tradução). Embaixo, **Adicionar ao modo Estudo** cria cards com a pergunta e as respostas e devolve ao Estudo os cards do baralho ligados àquela frase. |
| 🈁 **Kanji (N5)** | Os 80 kanji do N5 com leituras ON/KUN (kana + romaji), significado e uma palavra de exemplo. Aba *Aprender* e aba *Revisar decorados*. **Kanji decorado passa a aparecer no lugar do kana nas frases da Conversação** (o romaji continua lá). |

Também tem: **conta opcional com sincronização na nuvem** (Google ou e-mail, veja abaixo), [Política de Privacidade](privacidade.html), importação de **.apkg** do Anki, progresso salvo no aparelho com **backup em JSON** (exportar/importar), botão **📲 Instalar app** sempre visível no celular e funcionamento **offline** depois do primeiro acesso.

## Estrutura

```
index.html, manifest.json, sw.js   casca do app (PWA)
privacidade.html                   Política de Privacidade (LGPD), versão 1.0
css/app.css                        visual (tema escuro, laranja)
js/app.js                          telas e modos (não conhece o conteúdo)
js/core/pack.js                    carrega um pack e normaliza os cards pelo mapeamento "campos"
js/core/store.js                   progresso por pack no localStorage + backup
js/core/agenda.js                  ordem do Estudo e do Reforço
js/core/marcacao.js                texto marcado [[kana|漢字]]
js/core/apkg.js                    leitura de .apkg (JSZip + sql.js + fzstd)
js/core/nuvem-config.js            configuração do Firebase (null = nuvem desligada)
js/core/nuvem.js                   conta (Firebase Auth) e sincronização (Firestore)
js/core/mescla.js                  regra que junta o progresso do aparelho com o da nuvem
js/ui/conta.js                     telas Entrar, Ativar conta (idade/responsável/política) e Minha conta
js/ui/swipe.js                     carta arrastável (pointer events)
js/instalar.js                     botão "Instalar app"
vendor/                            JSZip, sql.js (wasm) e fzstd, locais (sem CDN)
packs/index.json                   lista de packs e o padrão
packs/japones/                     pack de japonês (pack.json, cards.json, frases.json, kanji.json)
tools/                             exportar o baralho, validar packs
firestore.rules, firebase.json     regras de segurança do banco (docs/FIREBASE.md)
testes/                            ponta a ponta (e2e.mjs), conta com Firebase de mentira (nuvem.mjs, mock-firebase/), regra de junção (mescla.test.mjs)
```

## Como criar um pack novo (outro idioma ou outro assunto)

1. Copie `packs/japones` para `packs/<seu-pack>`.
2. Edite `pack.json`:
   ```json
   {
     "id": "ingles", "nome": "Inglês", "idioma": "en", "descricao": "Vocabulário do dia a dia",
     "rotulos": { "frente": "Palavra", "leitura": "Pronúncia", "romaji": "", "traducao": "Tradução", "extra": "Exemplo" },
     "modos": { "estudo": true, "reforco": true, "conversacao": true, "kanji": false },
     "nomesModos": { "estudo": "Estudo", "reforco": "Reforço", "conversacao": "Conversação", "kanji": "" },
     "arquivos": { "cards": "cards.json", "frases": "frases.json" },
     "campos": { "id": "id", "grupo": "grupo", "frente": "palavra", "leitura": "ipa", "traducao": "pt", "extra": "exemplo" },
     "classeFonte": ""
   }
   ```
   - `campos` diz qual chave de cada objeto de `cards.json` vira frente, leitura, romaji, tradução, extra e grupo. Pode ser uma lista (`["kana","romaji"]`) para juntar campos.
   - Desligue em `modos` o que não fizer sentido (por exemplo `kanji` fora do japonês).
3. `cards.json`: uma lista de objetos com as chaves que você mapeou.
4. `frases.json` (Conversação): `{ "frases": [ { "id", "tema", "pergunta": {"jp","romaji","pt"}, "respostas": [{"jp","romaji","pt"}], "cards": ["ids do cards.json"] } ] }`. O campo `jp` é o texto na língua estudada; `romaji` é a leitura (pode ser a pronúncia, em outro idioma).
5. `kanji.json` (opcional, modo de "símbolos"): `{ "fonte": "...", "kanji": [ { "id", "kanji", "on": [{"kana","romaji"}], "kun": [...], "pt", "exemplo": {"palavra","leitura","romaji","pt"} } ] }`.
6. Registre o pack em `packs/index.json` e acrescente os arquivos novos à lista `ARQUIVOS` de `sw.js` (e troque `VERSAO`). Abra com `?pack=<id>` ou mude `padrao`.
7. Rode `node tools/validar-pack.mjs packs/<seu-pack>`.

### Texto marcado `[[kana|漢字]]`

Nas frases, cada palavra que tem kanji é escrita como `[[ひと|人]]`. O app mostra o **kanji só quando todos os kanji daquela marcação foram decorados** no modo Kanji; antes disso mostra o kana. Exemplo: `[[にほんご|日本語]]` vira 日本語 quando 日, 本 e 語 estiverem decorados. (元気 usa 元, que não está na lista do N5; por isso continua em kana até um pack futuro trazer esse kanji.)

## Progresso

Fica no `localStorage` do navegador (e, com conta, também na nuvem), uma chave por pack (`yc:<pack>:progresso`, e `yc:<pack>:baralhos` para os .apkg importados). Para cada card: `e` (total de "não decorei"), `eAntes` (quantos "não decorei" até ser decorado, usado no Reforço), `m` (decorado), `r` (acertos no Reforço), `t` (data da última mudança, usada na sincronização). Em **Progresso e backup** dá para exportar e importar tudo em JSON.

## Conta e sincronização (opcional)

Na tela inicial, **Entrar para salvar seu progresso em qualquer aparelho** abre o login (Google ou e-mail e senha, com "Esqueci minha senha"). Sem conta, nada muda: tudo fica no aparelho.

- **Primeiro acesso:** o app pergunta *"Você tem 18 anos ou mais?"*. Maiores só aceitam a Política de Privacidade. Menores precisam marcar que o pai, a mãe ou o responsável autorizou e escrever um **nome de identificação do responsável** (pode ser só o primeiro nome; ninguém mais vê). Sem isso a conta é apagada na hora e a pessoa continua sem conta.
- **Dados no Firestore:** `users/{uid}` (createdAt, policyVersion, acceptedAt, ageGroup e, para menores, guardianName, guardianConsent, guardianConsentAt) e `users/{uid}/packs/{packId}` (o progresso em JSON no campo `dados`, mais `atualizado`). As regras em `firestore.rules` deixam cada pessoa ler e gravar só o que é dela.
- **Sincronização:** ao abrir o app, ao entrar e ao voltar para ele, o app lê a nuvem, junta com o aparelho e grava nos dois lugares. Depois de cada resposta espera 2 s sem mexer e grava tudo de uma vez. Sem internet, continua salvando no aparelho e envia quando a rede volta. Um selo mostra o estado (☁️ Sincronizado, 🕓 Salvando, 📴 Sem internet).
- **Regra da junção** (`js/core/mescla.js`, nunca perde dado): por card e kanji, os contadores (não decorei, acertos, vistas) ficam com o **maior** valor e o estado (decorado ou não) vem da **mudança mais recente** (cada registro guarda `t`, a data da última mudança; registros antigos sem `t` usam o que tem mais atividade e, empatando, o decorado). Conversação: maior contador. Cards criados na Conversação: união. Grupos do Estudo: os do lado salvo por último. **Zerar progresso** grava `zeradoEm` e descarta dos dois lados o que for mais antigo, para o zerar não voltar da nuvem.
- **Minha conta:** e-mail, status, *Sincronizar agora*, *Baixar meus dados* (JSON com tudo o que está na nuvem), *Sair* (a cópia do aparelho fica) e *Excluir minha conta* (apaga perfil, progresso e o login; pede a senha ou a confirmação do Google).
- Os baralhos .apkg importados **não** vão para a nuvem (ficam no aparelho).

### Ligar o Firebase

Resumo (passo a passo completo em [docs/FIREBASE.md](docs/FIREBASE.md)):

1. Crie o projeto em <https://console.firebase.google.com> (plano gratuito, sem Analytics).
2. Registre um app da Web (**</>**) e copie o `firebaseConfig` para `js/core/nuvem-config.js`.
3. Authentication → Método de login: ative **E-mail/senha** e **Google**. Em Configurações → Domínios autorizados, adicione `yudai-cards.onrender.com`.
4. Crie o **Firestore** (modo de produção, `southamerica-east1`).
5. Publique as regras: cole `firestore.rules` em Firestore → Regras → Publicar (ou `firebase deploy --only firestore:rules`).
6. Troque `VERSAO` no `sw.js`, faça commit e publique.

O SDK do Firebase (v12.19.0, modular) vem do CDN `gstatic` só quando há configuração; o service worker não toca em pedidos de outros domínios, então login e banco sempre falam direto com o Google.

## Importar .apkg

Um .apkg é um zip com um banco SQLite. O app lê `collection.anki21b` (formato novo, comprimido com zstd), `collection.anki21` ou `collection.anki2`, nessa ordem. Depois você escolhe qual campo vira frente, leitura, romaji, tradução e extra (o app tenta adivinhar pelos nomes). Imagens e áudios não são importados. Se um .apkg novo der erro, exporte de novo no Anki marcando **"Suporte a versões antigas do Anki"**.

## Fontes do conteúdo

- **Lista de kanji do N5:** [JLPT Sensei — JLPT N5 Kanji List](https://jlptsensei.com/jlpt-n5-kanji-list/) (80 kanji). Não existe lista oficial do JLPT; essa é uma das referências mais usadas. As leituras ON/KUN foram conferidas uma a uma com o **KANJIDIC** (EDRDG) pela [kanjiapi.dev](https://kanjiapi.dev), e as palavras de exemplo com o dicionário de lá (as formas em ～ます são conjugações de verbos do dicionário). Para não sobrecarregar, cada kanji mostra só as leituras mais usadas.
- **Cards:** o baralho de japonês do 橙竜さま (`tools/exportar-japones.py`).
- **Frases da Conversação:** escritas para iniciantes, reaproveitando o vocabulário do baralho.

## Rodar e testar

```bash
python3 -m http.server 8080      # abra http://localhost:8080
node testes/e2e.mjs http://localhost:8080   # teste ponta a ponta (precisa de playwright-core e Chrome)
node testes/nuvem.mjs http://localhost:8080 # conta, idade/responsável e sincronização com Firebase de mentira
node testes/mescla.test.mjs                 # regra de junção do progresso
```

Publicado como **Static Site** no Render (`render.yaml`), que não dorme.

## Bibliotecas (em `vendor/`)

[JSZip](https://stuk.github.io/jszip/) (MIT/GPLv3), [sql.js](https://sql.js.org) (MIT), [fzstd](https://github.com/101arrowz/fzstd) (MIT).

---

Criado por Daniel Isamu · Sugestões, feedbacks e parcerias: [WhatsApp (44) 98850-7754](https://wa.me/5544988507754) · yudaitoryu@gmail.com
