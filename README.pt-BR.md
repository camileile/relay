<div align="center">

<img src="docs/assets/hero.pt-BR.svg" alt="Relay: do PC pro celular pelo seu Wi-Fi. Um notebook e um celular trocando arquivos e mensagens, com o código de pareamento 475 367." width="100%">

<br>

![Go](https://img.shields.io/badge/Go-1.27-111111?style=flat-square&logo=go&logoColor=white&labelColor=111111&color=CAFF33)
![React](https://img.shields.io/badge/React-19.3-111111?style=flat-square&logo=react&logoColor=white&labelColor=111111&color=CAFF33)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1-111111?style=flat-square&logo=typescript&logoColor=white&labelColor=111111&color=CAFF33)
![Vite](https://img.shields.io/badge/Vite-8.4-111111?style=flat-square&logo=vite&logoColor=white&labelColor=111111&color=CAFF33)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3-111111?style=flat-square&logo=tailwindcss&logoColor=white&labelColor=111111&color=CAFF33)
![Wails](https://img.shields.io/badge/Wails-2.17-111111?style=flat-square&labelColor=111111&color=F5F5F0)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-111111?style=flat-square&labelColor=111111&color=F5F5F0)

**[English](README.md)** · **Português**

**[Como funciona](#como-funciona)** · **[Rodar localmente](#rodar-localmente)** · **[API](#api)** · **[Segurança](#segurança)** · **[Identidade visual](#identidade-visual)**

</div>

<br>

O **Relay** passa arquivos e textos entre o PC e o celular pela rede Wi-Fi de casa. Sem nuvem, sem conta e sem instalar nada no celular: o PC roda um servidor pequeno em Go, mostra um QR code, e o celular abre o app direto no navegador.

> O nome é o revezamento: um aparelho passa o bastão pro outro, sem ninguém no meio. As duas setas do logo são essa troca, uma indo e outra voltando.

<img src="docs/assets/divider.svg" alt="" width="100%">

## Do pedido à caixa de entrada

O QR e o código manual levam ao mesmo pedido. A aprovação no computador libera a troca. O número de conferência ajuda a perceber, antes de aceitar, se o pedido veio do aparelho esperado.

| Ação | Onde acompanhar |
| --- | --- |
| Conferir o número, aprovar e receber mudanças de estado | [hub.go](hub.go) |
| Enviar e receber arquivos | [files.go](files.go) |
| Alternar entre pareamento e caixa de entrada | [Interface React](frontend/src.tsx) |

Os itens expiram em 15 minutos. Salve uma cópia local do que quiser manter.

## Como funciona

<img src="docs/assets/how-it-works.pt-BR.svg" alt="Três passos: o PC mostra um QR code, os dois aparelhos confirmam o mesmo número e os arquivos vão nos dois sentidos." width="100%">

1. **Abre no PC.** O Relay sobe um servidor HTTP no `127.0.0.1` e no IPv4 privado do PC, e mostra um QR code e um código de 6 dígitos.
2. **Confere.** O celular escaneia o QR (ou digita o código). Os dois aparelhos mostram o mesmo número de conferência, e a sessão só começa depois que o PC aprova.
3. **Manda e recebe.** Arquivos de até 512 MiB e textos vão nos dois sentidos. Cada tela recebe o estado novo na hora, por WebSocket.

<p align="center">
  <img src="docs/pairing.pt-BR.png" alt="Tela de pareamento no PC, com QR code e código manual" width="49%">
  <img src="docs/inbox.pt-BR.png" alt="Caixa de entrada no PC com uma mensagem e um arquivo recebidos do celular" width="49%">
</p>

## O que ele faz

|  |  |
| --- | --- |
| **Um executável só** | O frontend em React é embutido no binário com `go:embed`. No Windows, abre numa janela nativa (Wails + WebView2). |
| **Nada pra instalar no celular** | O celular usa o próprio navegador. |
| **Nos dois sentidos** | Do PC pro celular e do celular pro PC, arquivos e textos. |
| **Ao vivo** | A caixa de entrada atualiza sozinha por WebSocket, com ping a cada 20 segundos pra detectar queda. |
| **Some depois** | Itens expiram em 15 minutos e os arquivos ficam numa pasta temporária, apagada quando o Relay fecha. |
| **Português e inglês** | O app segue o idioma do navegador e tem um botão PT/EN no cabeçalho. |
| **Noite e Dia** | Tema escuro como padrão e tema claro, com layout pensado pro celular. |

<p align="center">
  <img src="docs/phone.pt-BR.png" alt="Tela do celular conectado, pronta para enviar arquivos ou texto" width="260">
</p>

<img src="docs/assets/divider.svg" alt="" width="100%">

## Rodar localmente

**Você vai precisar de:** Go 1.27+ e Node.js 22+. No Windows 10 e 11, o WebView2 já vem instalado.

```powershell
git clone https://github.com/camileile/relay.git
cd relay

cd frontend
npm ci
npm run build
cd ..

go run -tags desktop,production .
```

O frontend precisa ser compilado antes do Go, porque o `go:embed` empacota a pasta `frontend/dist` dentro do executável. As tags `desktop,production` são exigidas pelo Wails; sem elas, a janela não abre.

| Flag | O que faz |
| --- | --- |
| `-local` | Só neste computador, sem abrir a rede local |
| `-ip 192.168.x.x` | Escolhe qual IPv4 privado usar, se o PC tiver mais de uma rede |
| `-headless` | Mostra o endereço no terminal em vez de abrir a janela |

> [!TIP]
> Se o celular não abrir o endereço, confira se os dois estão no mesmo Wi-Fi e se o Firewall do Windows liberou o Relay na rede privada.

### Testes

```powershell
go test ./...
```

Os testes sobem o `hub` com `httptest`, sem rede de verdade. Eles cobrem o pareamento (PIN, link secreto, aprovação, limite de tentativas), a checagem de `Host`/`Origin` e do papel de cada aparelho, a ida e volta de arquivos com nomes maliciosos (`../../anexo ã.bin`), a expiração e limpeza dos temporários, e os uploads incompletos ou grandes demais.

### Gerar o instalador

```powershell
go build -tags desktop,production -ldflags "-w -s -H windowsgui" -o bin/Relay.exe .
makensis installer.nsi
```

O instalador sai em `bin/Relay-Setup.exe`, instala por usuário (sem pedir administrador) e cria o atalho no Menu Iniciar.

<img src="docs/assets/divider.svg" alt="" width="100%">

## API

Todas as rotas exigem `Host` igual ao endereço do Relay. Os `POST` e o WebSocket também exigem `Origin` do mesmo endereço. A chave da sessão vai no header `X-Relay`.

| Método | Rota | O que faz |
| --- | --- | --- |
| `POST` | `/pair` | O celular pede pareamento com o PIN ou o segredo do QR e recebe a sua chave |
| `POST` | `/approve` | O PC aprova o celular informando o número de conferência |
| `POST` | `/text` | Envia uma mensagem de texto (até 20 mil caracteres) |
| `POST` | `/file` | Envia um arquivo; o nome vai em `X-Name` e o tamanho em `Content-Length` |
| `POST` | `/save` | Baixa um arquivo recebido (formulário com `key` e `id`) |
| `POST` | `/remove` | Apaga um item recebido |
| `POST` | `/reset` | Encerra a sessão e gera códigos novos |
| `GET` | `/live` | WebSocket; a primeira mensagem é a chave, depois chega o estado a cada mudança |

Os erros voltam como códigos de status (`403`, `409`, `413`, `429`) com uma mensagem curta em inglês; a interface transforma isso em texto no idioma de quem usa.

<details>
<summary><b>Formato do estado no WebSocket</b></summary>

<br>

```json
{
  "Host": true,
  "Connected": true,
  "Local": false,
  "Code": "",
  "Check": "",
  "Address": "",
  "QR": "",
  "Inbox": [
    { "ID": "…", "Name": "foto-praia.jpg", "Size": 4404019, "Text": "" },
    { "ID": "…", "Name": "Message", "Size": 38, "Text": "https://…" }
  ]
}
```

Antes da aprovação, o PC recebe `Address`, `Code` e `QR` (um PNG em data URL), e os dois lados recebem `Check`. Depois, cada aparelho só vê na `Inbox` o que o **outro** mandou. Quando a sessão acaba, o servidor fecha o socket com o código `4001`.

</details>

### Limites

| O quê | Limite |
| --- | --- |
| Tentativas de PIN | 5 por minuto |
| Pedido de pareamento sem aprovação | expira em 90 segundos |
| Sessão sem ninguém conectado | códigos novos a cada 5 minutos |
| Sessão conectada sem uso | encerra em 30 minutos |
| Item recebido | expira em 15 minutos |
| Arquivo | 512 MiB cada, 1 GiB no total, 2 envios ao mesmo tempo |
| Caixa de entrada | 50 itens |

<img src="docs/assets/divider.svg" alt="" width="100%">

## Segurança

O Relay foi pensado pra uma rede de confiança, como o Wi-Fi de casa. A conexão é HTTP sem criptografia, e o app avisa isso na tela.

- **Um celular por vez.** Enquanto existe um aparelho conectado ou aguardando, novos pedidos de pareamento são recusados.
- **Aprovação dupla.** Acertar o PIN não basta: o PC precisa confirmar o mesmo número que aparece no celular.
- **Chaves por papel.** A chave do PC só vale vinda do loopback (`127.0.0.1`) e pelo endereço local; a do celular é gerada no pareamento e morre no reset.
- **Host e Origin.** Requisições com outro `Host` ou com `Origin` de outro site são recusadas, o que bloqueia DNS rebinding e CSRF.
- **Nome de arquivo é só rótulo.** O nome enviado é limpo (sem caminho, sem caracteres de controle) e o arquivo é salvo com um nome temporário aleatório.
- **Headers.** CSP restrita, `nosniff`, `Referrer-Policy: same-origin`, `frame-ancestors 'none'` e `Cache-Control: no-store`.
- **Limites de leitura.** Corpo JSON de no máximo 32 KiB, headers de 16 KiB e timeouts no servidor HTTP.

## Arquitetura

```text
relay/
├── main.go               Descobre o IP da rede, abre os listeners e sobe o servidor
├── hub.go                Estado da sessão: pareamento, aprovação, mensagens, expiração e WebSocket
├── files.go              Upload em streaming pra pasta temporária e download dos recebidos
├── hub_test.go           Testes do hub com httptest
├── window_windows.go     Janela nativa com Wails e caixa de erro do Windows
├── window_other.go       Fora do Windows, só mostra o endereço no terminal
├── installer.nsi         Instalador NSIS
└── frontend/             React 19, TypeScript, Tailwind CSS 4 e Vite
    ├── src.tsx           Telas de pareamento, envio e caixa de entrada
    ├── i18n.ts           Textos em português e inglês
    └── app.css           Tokens de cor e tipografia
```

Todo o estado fica num único `hub`, protegido por um `sync.Mutex`. Cada mudança fecha o channel `changed` e cria outro: isso acorda de uma vez todas as conexões de WebSocket que estão esperando, sem que quem mudou o estado precise saber quantas são. Os uploads reservam espaço antes de começar e gravam fora do lock, então um arquivo grande não trava o resto do app.

<img src="docs/assets/divider.svg" alt="" width="100%">

## Identidade visual

<img src="docs/assets/palette.pt-BR.svg" alt="Paleta do Relay: grafite #111111, limão #CAFF33, papel #F5F5F0 e musgo #506F00." width="100%">

- **Duas cores fazem o trabalho.** O grafite `#111111` é o fundo e o limão `#CAFF33` é o sinal: ação principal, estado conectado e o logo. No tema claro, o sinal vira musgo `#506F00` pra manter o contraste.
- **Tipografia.** [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) nos títulos e textos e [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) nos códigos, rótulos e tamanhos de arquivo.
- **Forma.** Cartões com cantos arredondados, bordas finas e brilho verde só onde existe conexão.
- **Voz.** Curta e em português: "Conecte seu celular.", "O que vamos enviar?", "Envio concluído. Confira a caixa de entrada no outro aparelho."

Os tokens estão em [`frontend/app.css`](frontend/app.css), os textos em [`frontend/i18n.ts`](frontend/i18n.ts) e o logo em [`frontend/public/mark.svg`](frontend/public/mark.svg).

<br>

<div align="center">

<img src="frontend/public/mark.svg" alt="Logo do Relay" width="48">

<sub><b>Relay</b> · do PC pro celular, pelo seu Wi-Fi.</sub>

</div>
