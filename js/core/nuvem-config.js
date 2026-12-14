// Configuração do Firebase (login e sincronização na nuvem). É o ÚNICO arquivo a mudar para ligar a nuvem.
//
// Enquanto for null, o app funciona como sempre (progresso só neste aparelho) e a tela inicial
// mostra "em breve" no lugar do botão de entrar.
//
// Para ligar: Console do Firebase → Configurações do projeto → Seus apps → app da Web → "Configuração do SDK"
// e cole aqui o objeto firebaseConfig, assim (os valores abaixo são só exemplo):
//
// export const FIREBASE_CONFIG = {
//   apiKey: "AIza...",
//   authDomain: "yudai-cards.firebaseapp.com",
//   projectId: "yudai-cards",
//   storageBucket: "yudai-cards.firebasestorage.app",
//   messagingSenderId: "123456789012",
//   appId: "1:123456789012:web:abc123def456",
// };
//
// Esses valores não são senha: ficam visíveis no navegador em todo app Firebase. Quem protege os dados
// são as regras do firestore.rules (cada pessoa só lê e grava o que é dela). Passo a passo: docs/FIREBASE.md
export const FIREBASE_CONFIG = null;
