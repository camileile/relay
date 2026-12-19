export type Lang = "pt" | "en";

const pt = {
  locale: "pt-BR",
  title: "Relay · Rede local",
  switchTo: "EN",
  switchLabel: "Switch to English",
  reconnecting: "Reconectando…",
  localMode: "Modo local",
  localNetwork: "Rede local",
  history: "Histórico",
  toggleTheme: "Alternar tema",
  back: "Voltar",
  clearHistory: "Limpar histórico",
  historyNote: "Atividade desta janela. Fechar ou recarregar limpa a lista.",
  historyEmpty: "Nenhuma transferência nesta janela.",
  received: "Recebido",
  sent: "Enviado",
  messageSent: "Mensagem enviada",
  connectTitle: "Conectar ao PC",
  connectNote:
    "Digite os seis números que aparecem no computador. Use somente uma rede Wi-Fi de confiança.",
  manualCode: "Código manual",
  connecting: "Conectando…",
  requestConnection: "Pedir conexão",
  connectingNote:
    "Confira se o Relay está aberto no computador e os dois aparelhos estão na mesma rede.",
  pairing: "Pareamento",
  pairTitle: ["Conecte seu", "celular"],
  pairLocal:
    "Somente neste computador. Conecte o PC ao Wi-Fi e reinicie o Relay para usar o celular.",
  pairLan:
    "Na mesma rede Wi-Fi, aponte a câmera para o QR Code ou abra este endereço e digite o código.",
  qrAlt: "QR Code de pareamento",
  copyCode: "Copiar código",
  allowTitle: "Permitir conexão?",
  waitingTitle: "Aguardando o PC",
  checkNote:
    "Confira se este número é igual nos dois aparelhos antes de permitir a conexão.",
  decline: "Recusar",
  cancel: "Cancelar",
  allow: "Permitir",
  connected: "Conectado",
  phone: "Celular",
  computer: "Computador",
  disconnect: "Desconectar",
  inbox: "Recebidos",
  inboxNote: "Salve antes de desconectar. Os itens expiram em 15 minutos.",
  message: "Mensagem",
  copyMessage: "Copiar mensagem",
  save: "Salvar",
  removeReceived: "Remover recebido",
  sending: "Enviando",
  ready: "Tudo pronto?",
  whatToSend: "O que vamos enviar?",
  items: (n: number) => (n === 1 ? "1 item" : n + " itens"),
  sendTo: (who: string) => "Envie arquivos ou texto para o " + who + ".",
  calculating: "Calculando…",
  remove: "Remover",
  add: "Adicionar",
  send: "Enviar",
  dropHere: "Arraste os arquivos aqui",
  pickOnPhone: "Escolha no celular",
  sizeNote: "Até 512 MiB por arquivo.",
  chooseFiles: "Escolher arquivos",
  sendText: "Enviar texto",
  footer:
    "Use apenas uma rede de confiança. A conexão local usa HTTP sem criptografia.",
  removeTitle: "Remover este item?",
  disconnectTitle: "Desconectar os aparelhos?",
  removeNote: "A cópia temporária será apagada do Relay.",
  disconnectNote: "Os itens que ainda não foram salvos serão perdidos.",
  confirm: "Confirmar",
  close: "Fechar",
  writeMessage: "Escreva uma mensagem",
  sendMessage: "Enviar mensagem",
  copied: "Copiado.",
  copyPrompt: "Copie o texto",
  limits: "Máximo de 512 MiB por arquivo, 50 itens e 1 GiB por lote.",
  sendDone: "Envio concluído. Confira a caixa de entrada no outro aparelho.",
  messageDone: "Mensagem enviada.",
  sessionEnded: "Conexão encerrada. Para voltar, faça o pareamento novamente.",
  sendCancelled: "Envio cancelado.",
  networkFailed: "Falha de conexão. Tente novamente.",
  errBusy: "Já existe um aparelho conectado ou aguardando.",
  errWait: "Aguarde um minuto antes de tentar novamente.",
  errCode: "Código inválido ou expirado.",
  errTooLarge: "Confira o nome e o limite de 512 MiB por arquivo.",
  errFull: "Caixa cheia ou ocupada. Remova itens recebidos e tente novamente.",
  errSend: "Não foi possível enviar.",
  errRefused: "A sessão terminou ou o pedido foi recusado.",
};

export type Strings = typeof pt;

const en: Strings = {
  locale: "en-US",
  title: "Relay · Local network",
  switchTo: "PT",
  switchLabel: "Mudar para português",
  reconnecting: "Reconnecting…",
  localMode: "Local mode",
  localNetwork: "Local network",
  history: "History",
  toggleTheme: "Toggle theme",
  back: "Back",
  clearHistory: "Clear history",
  historyNote: "Activity in this window. Closing or reloading clears the list.",
  historyEmpty: "No transfers in this window.",
  received: "Received",
  sent: "Sent",
  messageSent: "Message sent",
  connectTitle: "Connect to the PC",
  connectNote:
    "Type the six digits shown on the computer. Only use a Wi-Fi network you trust.",
  manualCode: "Manual code",
  connecting: "Connecting…",
  requestConnection: "Request connection",
  connectingNote:
    "Make sure Relay is open on the computer and both devices are on the same network.",
  pairing: "Pairing",
  pairTitle: ["Connect your", "phone"],
  pairLocal:
    "This computer only. Connect the PC to Wi-Fi and restart Relay to use your phone.",
  pairLan:
    "On the same Wi-Fi network, point the camera at the QR code or open this address and type the code.",
  qrAlt: "Pairing QR code",
  copyCode: "Copy code",
  allowTitle: "Allow connection?",
  waitingTitle: "Waiting for the PC",
  checkNote:
    "Make sure this number is the same on both devices before allowing the connection.",
  decline: "Decline",
  cancel: "Cancel",
  allow: "Allow",
  connected: "Connected",
  phone: "Phone",
  computer: "Computer",
  disconnect: "Disconnect",
  inbox: "Received",
  inboxNote: "Save before disconnecting. Items expire in 15 minutes.",
  message: "Message",
  copyMessage: "Copy message",
  save: "Save",
  removeReceived: "Remove received item",
  sending: "Sending",
  ready: "All set?",
  whatToSend: "What are we sending?",
  items: (n: number) => (n === 1 ? "1 item" : n + " items"),
  sendTo: (who: string) => "Send files or text to the " + who + ".",
  calculating: "Calculating…",
  remove: "Remove",
  add: "Add",
  send: "Send",
  dropHere: "Drop files here",
  pickOnPhone: "Pick on your phone",
  sizeNote: "Up to 512 MiB per file.",
  chooseFiles: "Choose files",
  sendText: "Send text",
  footer:
    "Only use a network you trust. The local connection uses unencrypted HTTP.",
  removeTitle: "Remove this item?",
  disconnectTitle: "Disconnect the devices?",
  removeNote: "The temporary copy will be deleted from Relay.",
  disconnectNote: "Items that haven't been saved will be lost.",
  confirm: "Confirm",
  close: "Close",
  writeMessage: "Write a message",
  sendMessage: "Send message",
  copied: "Copied.",
  copyPrompt: "Copy the text",
  limits: "Up to 512 MiB per file, 50 items and 1 GiB per batch.",
  sendDone: "Sent. Check the inbox on the other device.",
  messageDone: "Message sent.",
  sessionEnded: "Connection closed. Pair again to come back.",
  sendCancelled: "Upload cancelled.",
  networkFailed: "Connection failed. Try again.",
  errBusy: "Another device is already connected or waiting.",
  errWait: "Wait a minute before trying again.",
  errCode: "Invalid or expired code.",
  errTooLarge: "Check the file name and the 512 MiB per file limit.",
  errFull: "Inbox full or busy. Remove received items and try again.",
  errSend: "Couldn't send.",
  errRefused: "The session ended or the request was refused.",
};

export const strings: Record<Lang, Strings> = { pt, en };

export function initialLang(): Lang {
  const saved = localStorage.getItem("lang");
  if (saved === "pt" || saved === "en") return saved;
  return navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en";
}

// The server answers with status codes; the interface turns them into text.
export function failure(t: Strings, route: string, status: number): string {
  if (route === "pair") {
    if (status === 409) return t.errBusy;
    if (status === 429) return t.errWait;
    if (status === 403) return t.errCode;
  }
  if (route === "file") {
    if (status === 413) return t.errTooLarge;
    if (status === 409) return t.errFull;
    return t.errSend;
  }
  return t.errRefused;
}
