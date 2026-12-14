// Configuração do Firebase (login e sincronização na nuvem). É o ÚNICO arquivo a mudar para ligar a nuvem.
//
// null = nuvem desligada: o app funciona como sempre (progresso só neste aparelho) e a tela inicial
// mostra "em breve" no lugar do botão de entrar.
//
// Esses valores não são senha: ficam visíveis no navegador em todo app Firebase. Quem protege os dados
// são as regras do firestore.rules (cada pessoa só lê e grava o que é dela). Passo a passo: docs/FIREBASE.md
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCLIMLi1MEmr_9-Cfxm-7uA-d6PjaNjN3w",
  authDomain: "yudai-cards.firebaseapp.com",
  projectId: "yudai-cards",
  storageBucket: "yudai-cards.firebasestorage.app",
  messagingSenderId: "319014925329",
  appId: "1:319014925329:web:99efa97924cb5de1c9adb0",
};
