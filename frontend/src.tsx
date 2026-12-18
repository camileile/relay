import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Radio,
  Wifi,
  Sun,
  Moon,
  Copy,
  Smartphone,
  Laptop,
  Link2Off,
  Check,
  File,
  FolderUp,
  Paperclip,
  Type,
  Send,
  X,
  Download,
  Trash2,
  ArrowLeft,
  History,
  ScanLine,
  Clock3,
  Plus,
  Inbox,
} from "lucide-react";
import "./app.css";

type Item = { ID: string; Name: string; Size: number; Text: string };
type State = {
  Host: boolean;
  Connected: boolean;
  Local: boolean;
  Check: string;
  Code: string;
  QR: string;
  Address: string;
  Inbox: Item[] | null;
};
type Entry = { title: string; time: string };
const hash = new URLSearchParams(location.hash.slice(1));
const initial = hash.has("join")
  ? ""
  : hash.get("host") || sessionStorage.getItem("relay") || "";
if (location.hash) history.replaceState(null, "", "/");
const format = (value: number) =>
  value >= 1048576
    ? (value / 1048576).toFixed(1) + " MB"
    : value >= 1024
      ? Math.round(value / 1024) + " KB"
      : value + " B";
const group = (s: string) => s.slice(0, 3) + " " + s.slice(3);
async function post(route: string, key: string, body: object = {}) {
  const r = await fetch("/" + route, {
    method: "POST",
    headers: { "X-Relay": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok)
    throw new Error(text || "A sessão terminou ou o pedido foi recusado.");
  return text;
}
function App() {
  const [key, setKey] = useState(initial),
    [state, set] = useState<State>(),
    [online, onlineSet] = useState(false);
  const [light, theme] = useState(localStorage.getItem("theme") === "light"),
    [code, pin] = useState(""),
    [notice, tell] = useState("");
  const [recent, show] = useState(false),
    [records, record] = useState<Entry[]>([]),
    [files, choose] = useState<File[]>([]);
  const [sending, busy] = useState(false),
    [done, progress] = useState(0),
    [rate, speed] = useState(0),
    [waiting, wait] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null);
  const upload = useRef<XMLHttpRequest | null>(null),
    last = useRef(new Set<string>()),
    alertTimer = useRef(0);
  const confirmation = useRef<HTMLDialogElement>(null);
  const [removeID, setRemoveID] = useState("");
  function ask(id = "") {
    setRemoveID(id);
    confirmation.current?.showModal();
  }
  function clearDraft() {
    upload.current?.abort();
    choose([]);
    confirmation.current?.close();
    dialog.current?.close();
    if (input.current) input.current.value = "";
  }
  const total = files.reduce((n, f) => n + f.size, 0);
  function toast(s: string) {
    tell(s);
    clearTimeout(alertTimer.current);
    alertTimer.current = window.setTimeout(() => tell(""), 4000);
  }
  function log(title: string) {
    record((old) =>
      [{ title, time: new Date().toLocaleTimeString("pt-BR") }, ...old].slice(
        0,
        40,
      ),
    );
  }
  async function join(value: string) {
    wait(true);
    try {
      setKey(await post("pair", "", { code: value }));
      pin("");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (hash.get("join")) void join(hash.get("join")!);
  }, []);
  useEffect(() => {
    document.body.classList.toggle("light", light);
    localStorage.setItem("theme", light ? "light" : "dark");
  }, [light]);
  useEffect(() => {
    if (!key) {
      sessionStorage.removeItem("relay");
      set(undefined);
      return;
    }
    sessionStorage.setItem("relay", key);
    let stopped = false,
      timer = 0,
      socket: WebSocket;
    function open() {
      socket = new WebSocket("ws://" + location.host + "/live");
      socket.onopen = () => socket.send(key);
      socket.onmessage = (e) => {
        const data: State = JSON.parse(e.data);
        onlineSet(true);
        set(data);
        if (!data.Connected) {
          clearDraft();
        }
        for (const f of data.Inbox || [])
          if (!last.current.has(f.ID)) log("Recebido · " + f.Name);
        last.current = new Set((data.Inbox || []).map((f) => f.ID));
      };
      socket.onclose = (e) => {
        if (stopped) return;
        onlineSet(false);
        if (e.code === 4001) {
          clearDraft();
          setKey("");
          toast("Conexão encerrada. Para voltar, faça o pareamento novamente.");
          return;
        }
        timer = window.setTimeout(open, 2000);
      };
    }
    open();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, [key]);
  async function act(route: string, id = "") {
    try {
      await post(route, key, { id });
    } catch (e) {
      toast((e as Error).message);
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      if (!ok) {
        window.prompt("Copie o texto", text);
        return;
      }
    }
    toast("Copiado.");
  }
  function add(selected: FileList | null) {
    if (!selected || sending) return;
    const next = files.concat(Array.from(selected));
    if (
      next.some((f) => f.size > 512 * 1024 ** 2) ||
      next.length > 50 ||
      next.reduce((n, f) => n + f.size, 0) > 1024 ** 3
    ) {
      toast("Máximo de 512 MiB por arquivo, 50 itens e 1 GiB por lote.");
      return;
    }
    choose(next);
  }
  async function send() {
    busy(true);
    speed(0);
    progress(0);
    const start = performance.now();
    let finished = 0,
      bytes = 0;
    try {
      for (const file of files) {
        await new Promise<void>((resolve, reject) => {
          const xhr = (upload.current = new XMLHttpRequest());
          xhr.open("POST", "/file");
          xhr.setRequestHeader("X-Relay", key);
          xhr.setRequestHeader("X-Name", encodeURIComponent(file.name));
          xhr.upload.onprogress = (e) => {
            const n = bytes + e.loaded;
            progress(n);
            speed((n * 1000) / Math.max(1, performance.now() - start));
          };
          xhr.onload = () =>
            xhr.status === 201
              ? resolve()
              : reject(
                  new Error(xhr.responseText || "Não foi possível enviar."),
                );
          xhr.onabort = () => reject(new Error("Envio cancelado."));
          xhr.onerror = () =>
            reject(new Error("Falha de conexão. Tente novamente."));
          xhr.send(file);
        });
        bytes += file.size;
        finished++;
        log("Enviado · " + file.name);
      }
      toast("Envio concluído. Confira a caixa de entrada no outro aparelho.");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      upload.current = null;
      busy(false);
      choose(files.slice(finished));
    }
  }
  const remote = state?.Host ? "Celular" : "Computador";
  const connected = state?.Connected;
  return (
    <div id="stage">
      <div id="shell">
        <header>
          <div className="brand">
            <img src="/mark.svg" className="mark" alt="" />
            Relay
          </div>
          <div className="tools">
            <div className="network">
              <Wifi />
              {!online && key
                ? "Reconectando…"
                : state?.Local
                  ? "Modo local"
                  : "Rede local"}
            </div>
            <button aria-label="Histórico" onClick={() => show(!recent)}>
              <History />
              Histórico
            </button>
            <button
              className="square"
              aria-label="Alternar tema"
              onClick={() => theme(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
          </div>
        </header>
        <main id="main">
          {recent ? (
            <section className="flow history">
              <button onClick={() => show(false)}>
                <ArrowLeft />
                Voltar
              </button>
              <div className="split">
                <h2>
                  Histórico<span className="accent">.</span>
                </h2>
                <button
                  onClick={() => record([])}
                  aria-label="Limpar histórico"
                >
                  <Trash2 />
                </button>
              </div>
              <p>Atividade desta janela. Fechar ou recarregar limpa a lista.</p>
              <div className="box">
                {records.length ? (
                  records.map((r, i) => (
                    <div key={i} className="file">
                      <b className="ellipsis">{r.title}</b>
                      <small>{r.time}</small>
                    </div>
                  ))
                ) : (
                  <p>Nenhuma transferência nesta janela.</p>
                )}
              </div>
            </section>
          ) : !key ? (
            <section className="prompt">
              <div className="device big">
                <ScanLine />
              </div>
              <h2>
                Conectar ao PC<span className="accent">.</span>
              </h2>
              <p>
                Digite os seis números que aparecem no computador. Use somente
                uma rede Wi-Fi de confiança.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  join(code);
                }}
              >
                <input
                  aria-label="Código manual"
                  className="pin"
                  inputMode="numeric"
                  autoComplete="off"
                  value={code}
                  placeholder="000 000"
                  onChange={(e) =>
                    pin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
                <button
                  className="primary"
                  disabled={waiting || code.length !== 6}
                >
                  {waiting ? "Conectando…" : "Pedir conexão"}
                </button>
              </form>
            </section>
          ) : !state || !online ? (
            <section className="prompt">
              <div className="device big">
                <Wifi />
              </div>
              <h2>Conectando…</h2>
              <p>
                Confira se o Relay está aberto no computador e os dois aparelhos
                estão na mesma rede.
              </p>
            </section>
          ) : state.Code ? (
            <section className="pair">
              <div className="intro">
                <div className="eyebrow">
                  <Radio /> Pareamento
                </div>
                <h1>
                  Conecte seu <br />
                  celular<span className="accent">.</span>
                </h1>
                <p>
                  {state.Local
                    ? "Somente neste computador. Conecte o PC ao Wi-Fi e reinicie o Relay para usar o celular."
                    : "Na mesma rede Wi-Fi, aponte a câmera para o QR Code ou abra este endereço e digite o código."}
                </p>
                <button className="address" onClick={() => copy(state.Address)}>
                  {state.Address}
                  <Copy />
                </button>
                <img className="art" src="/pair.svg" alt="" />
              </div>
              <div className="qrwrap">
                <div className="qrcard">
                  <div className="qrframe">
                    {[1, 2, 3, 4].map((i) => (
                      <i className="corner" key={i} />
                    ))}
                    <img
                      src={state.QR}
                      className="wide"
                      alt="QR Code de pareamento"
                    />
                  </div>
                  <div className="code split">
                    <div>
                      <small>Código manual</small>
                      <div className="digits">{group(state.Code)}</div>
                    </div>
                    <button
                      className="square"
                      onClick={() => copy(state.Code)}
                      aria-label="Copiar código"
                    >
                      <Copy />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ) : !connected ? (
            <section className="prompt">
              <div className="device big">
                {state.Host ? <Smartphone /> : <Clock3 />}
              </div>
              <h2>{state.Host ? "Permitir conexão?" : "Aguardando o PC"}</h2>
              <p>
                Confira se este número é igual nos dois aparelhos antes de
                permitir a conexão.
              </p>
              <div className="digits accent">{group(state.Check)}</div>
              <br />
              <div className="row">
                <button className="outline" onClick={() => act("reset")}>
                  <X />
                  {state.Host ? "Recusar" : "Cancelar"}
                </button>
                {state.Host && (
                  <button
                    className="primary"
                    onClick={() => act("approve", state.Check)}
                  >
                    <Check />
                    Permitir
                  </button>
                )}
              </div>
            </section>
          ) : (
            <section className="flow">
              <div className="peer split">
                <div className="row">
                  <div className="device">
                    {state.Host ? <Smartphone /> : <Laptop />}
                  </div>
                  <div>
                    <div className="eyebrow">Conectado</div>
                    <b>{remote}</b>
                  </div>
                </div>
                <button
                  className="outline"
                  aria-label="Desconectar"
                  onClick={() => ask()}
                >
                  <Link2Off />
                  Desconectar
                </button>
              </div>
              {state.Inbox?.length ? (
                <div className="box mb-6">
                  <div className="eyebrow">
                    <Inbox />
                    Recebidos · {state.Inbox.length}
                  </div>
                  <p className="note">
                    Salve antes de desconectar. Os itens expiram em 15 minutos.
                  </p>
                  {state.Inbox.map((f) => (
                    <div key={f.ID} className="file">
                      <div className="grow">
                        <b>{f.Name}</b>
                        {f.Text ? (
                          <p className="message">{f.Text}</p>
                        ) : (
                          <p>{format(f.Size)}</p>
                        )}
                      </div>
                      {f.Text ? (
                        <button
                          aria-label="Copiar mensagem"
                          onClick={() => copy(f.Text)}
                        >
                          <Copy />
                        </button>
                      ) : (
                        <form action="/save" method="post">
                          <input type="hidden" name="key" value={key} />
                          <input type="hidden" name="id" value={f.ID} />
                          <button className="primary" aria-label="Salvar">
                            <Download />
                            Salvar
                          </button>
                        </form>
                      )}
                      <button
                        className="square"
                        aria-label="Remover recebido"
                        onClick={() => ask(f.ID)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <h2>
                {sending
                  ? "Enviando"
                  : files.length
                    ? "Tudo pronto?"
                    : "O que vamos enviar?"}
              </h2>
              <p className="sub">
                {files.length
                  ? files.length +
                    (files.length === 1 ? " item · " : " itens · ") +
                    format(total)
                  : "Envie arquivos ou texto para o " +
                    remote.toLowerCase() +
                    "."}
              </p>
              {sending ? (
                <div className="box">
                  <b className="percent accent">
                    {Math.floor((100 * done) / Math.max(1, total))}%
                  </b>
                  <progress max={total || 1} value={done} />
                  <div className="split metrics mono">
                    <span>
                      {format(done)} / {format(total)}
                    </span>
                    <span>{format(rate)}/s</span>
                    <span>
                      {rate
                        ? Math.ceil((total - done) / rate) + " s"
                        : "Calculando…"}
                    </span>
                  </div>
                  <button
                    className="outline mt-4"
                    onClick={() => upload.current?.abort()}
                  >
                    <X />
                    Cancelar
                  </button>
                </div>
              ) : files.length ? (
                <>
                  <div className="box">
                    {files.map((f, i) => (
                      <div key={i} className="file">
                        <File />
                        <div className="grow">
                          <b>{f.name}</b>
                          <p>{format(f.size)}</p>
                        </div>
                        <button
                          className="square"
                          aria-label="Remover"
                          onClick={() =>
                            choose(files.filter((_, j) => i !== j))
                          }
                        >
                          <X />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="controls">
                    <button
                      className="outline"
                      onClick={() => picker.current?.click()}
                    >
                      <Plus />
                      Adicionar
                    </button>
                    <button className="primary" onClick={send}>
                      <Send />
                      Enviar
                    </button>
                  </div>
                </>
              ) : (
                <div
                  className="drop"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.add("drag");
                  }}
                  onDragLeave={(e) => e.currentTarget.classList.remove("drag")}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove("drag");
                    add(e.dataTransfer.files);
                  }}
                >
                  <div className="device">
                    <FolderUp />
                  </div>
                  <h3>
                    {state.Host
                      ? "Arraste os arquivos aqui"
                      : "Escolha no celular"}
                  </h3>
                  <p>Até 512 MiB por arquivo.</p>
                  <div className="row">
                    <button
                      className="primary"
                      onClick={() => picker.current?.click()}
                    >
                      <Paperclip />
                      Escolher arquivos
                    </button>
                    <button
                      className="outline"
                      onClick={() => dialog.current?.showModal()}
                    >
                      <Type />
                      Enviar texto
                    </button>
                  </div>
                </div>
              )}
              <input
                ref={picker}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </section>
          )}
        </main>
        <footer>
          Use apenas uma rede de confiança. A conexão local usa HTTP sem
          criptografia.
        </footer>
        <dialog ref={confirmation} aria-labelledby="confirm-title">
          <h3 id="confirm-title">
            {removeID ? "Remover este item?" : "Desconectar os aparelhos?"}
          </h3>
          <p className="sub">
            {removeID
              ? "A cópia temporária será apagada do Relay."
              : "Os itens que ainda não foram salvos serão perdidos."}
          </p>
          <form method="dialog" className="row">
            <button autoFocus>Cancelar</button>
            <button
              className="primary"
              onClick={() => act(removeID ? "remove" : "reset", removeID)}
            >
              Confirmar
            </button>
          </form>
        </dialog>
        <dialog ref={dialog}>
          <div className="split">
            <h3>Enviar texto</h3>
            <button aria-label="Fechar" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          <textarea
            placeholder="Escreva uma mensagem"
            maxLength={5000}
            ref={input}
          />
          <button
            className="primary"
            onClick={async () => {
              const t = input.current!.value.trim();
              if (!t) return;
              try {
                await post("text", key, { text: t });
                log("Mensagem enviada");
                input.current!.value = "";
                dialog.current?.close();
                toast("Mensagem enviada.");
              } catch (e) {
                toast((e as Error).message);
              }
            }}
          >
            <Send />
            Enviar mensagem
          </button>
        </dialog>
        {notice && (
          <div id="toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
