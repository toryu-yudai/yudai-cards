# Ligar o login e a sincronização (Firebase)

Sem configuração, o Yūdai Cards funciona como sempre: progresso só no aparelho e, na tela inicial, a frase "Em breve: entrar para salvar seu progresso em qualquer aparelho". Para ligar a conta na nuvem é preciso um projeto Firebase (plano gratuito **Spark** serve) e colar a configuração num único arquivo.

## 1. Criar o projeto

1. Entre em <https://console.firebase.google.com> com a conta **yudaitoryu@gmail.com**.
2. **Criar um projeto** → nome `yudai-cards` → pode **desativar o Google Analytics** (o app não usa analytics, e a política de privacidade promete isso) → Criar.

## 2. Registrar o app da Web e pegar a configuração

1. Na página inicial do projeto, clique no ícone **</>** (Web).
2. Apelido: `Yūdai Cards`. **Não** marque "Firebase Hosting". Registrar app.
3. Aparece um bloco `const firebaseConfig = { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId }`. Copie esse objeto.
4. Cole em `js/core/nuvem-config.js`, trocando `export const FIREBASE_CONFIG = null;` por `export const FIREBASE_CONFIG = { ...os valores... };`.
   (Esses valores não são senha; quem protege os dados são as regras do passo 5.)

## 3. Ligar os jeitos de entrar

**Criação → Authentication → Vamos começar → Método de login**:

1. **E-mail/senha** → Ativar (só a primeira chave; "Link de e-mail" fica desligado) → Salvar.
2. **Google** → Ativar → escolha o e-mail de suporte (yudaitoryu@gmail.com) → Salvar.
3. **Authentication → Configurações → Domínios autorizados → Adicionar domínio** → `yudai-cards.onrender.com`. (`localhost` já vem na lista.)
4. Opcional: **Authentication → Modelos** → idioma **Português (Brasil)** para os e-mails de redefinição de senha.

## 4. Criar o banco Firestore

**Criação → Firestore Database → Criar banco de dados** → edição **Standard** → local: `southamerica-east1 (São Paulo)` (fica mais perto e evita transferência internacional do banco; a autenticação do Google continua global, por isso a política fala em servidores fora do Brasil) → iniciar em **modo de produção** → Criar.

## 5. Publicar as regras de segurança

Jeito mais simples (pelo navegador): **Firestore Database → Regras**, apague tudo, cole o conteúdo de `firestore.rules` deste repositório e clique em **Publicar**.

Pela linha de comando (alternativa):

```bash
npm i -g firebase-tools
firebase login
firebase use --add            # escolha o projeto yudai-cards
firebase deploy --only firestore:rules
```

O que as regras garantem: cada pessoa só lê e grava `users/{seu uid}` e `users/{seu uid}/packs/*`; o perfil precisa ter idade e aceite da política (e, para menores, `guardianConsent == true` e um `guardianName` de 1 a 80 caracteres); o progresso só pode ser gravado depois que o perfil existe; tamanhos e tipos são conferidos. Qualquer outro caminho é negado.

## 6. Publicar o app

Faça commit do `nuvem-config.js`, envie para o GitHub e publique no Render. Troque `VERSAO` no `sw.js` para os aparelhos pegarem a versão nova logo.

## Conferir

Abra o app → **Entrar para salvar seu progresso em qualquer aparelho** → crie uma conta → responda a idade → aceite a política. Em **Minha conta** deve aparecer "☁️ Sincronizado". No console, **Firestore → Dados** mostra `users/<uid>` e `users/<uid>/packs/japones`.
