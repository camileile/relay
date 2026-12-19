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
  Languages,
} from "lucide-react";
import "./app.css";
import { failure, initialLang, strings, type Lang } from "./i18n";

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
type Entry = {
  kind: "received" | "sent" | "message";
  name: string;
  time: Date;
};
type Refusal = Error & { route: string; status: number };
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
  if (!r.ok) throw refusal(route, r.status);
  return text;
}
function refusal(route: string, status: number): Refusal {
  return Object.assign(new Error(route + " " + status), { route, status });
}
function App() {
  const [key, setKey] = useState(initial),
    [state, set] = useState<State>(),
    [online, onlineSet] = useState(false);
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = strings[lang];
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
  function explain(err: unknown) {
    const e = err as Partial<Refusal> & Error;
    return e.status ? failure(t, e.route!, e.status) : e.message;
  }
  function log(kind: Entry["kind"], name = "") {
    record((old) => [{ kind, name, time: new Date() }, ...old].slice(0, 40));
  }
  async function join(value: string) {
    wait(true);
    try {
      setKey(await post("pair", "", { code: value }));
      pin("");
    } catch (err) {
      toast(explain(err));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (hash.get("join")) void join(hash.get("join")!);
  }, []);
  useEffect(() => {
    document.documentElement.lang = t.locale;
    document.title = t.title;
    localStorage.setItem("lang", lang);
  }, [lang]);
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
          if (!last.current.has(f.ID)) log("received", f.Text ? "" : f.Name);
        last.current = new Set((data.Inbox || []).map((f) => f.ID));
      };
      socket.onclose = (e) => {
        if (stopped) return;
        onlineSet(false);
        if (e.code === 4001) {
          clearDraft();
          setKey("");
          toast(t.sessionEnded);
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
      toast(explain(e));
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
        window.prompt(t.copyPrompt, text);
        return;
      }
    }
    toast(t.copied);
  }
  function add(selected: FileList | null) {
    if (!selected || sending) return;
    const next = files.concat(Array.from(selected));
    if (
      next.some((f) => f.size > 512 * 1024 ** 2) ||
      next.length > 50 ||
      next.reduce((n, f) => n + f.size, 0) > 1024 ** 3
    ) {
      toast(t.limits);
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
              : reject(refusal("file", xhr.status));
          xhr.onabort = () => reject(new Error(t.sendCancelled));
          xhr.onerror = () => reject(new Error(t.networkFailed));
          xhr.send(file);
        });
        bytes += file.size;
        finished++;
        log("sent", file.name);
      }
      toast(t.sendDone);
    } catch (err) {
      toast(explain(err));
    } finally {
      upload.current = null;
      busy(false);
      choose(files.slice(finished));
    }
  }
  const remote = state?.Host ? t.phone : t.computer;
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
                ? t.reconnecting
                : state?.Local
                  ? t.localMode
                  : t.localNetwork}
            </div>
            <button aria-label={t.history} onClick={() => show(!recent)}>
              <History />
              {t.history}
            </button>
            <button
              aria-label={t.switchLabel}
              title={t.switchLabel}
              onClick={() => setLang(lang === "pt" ? "en" : "pt")}
            >
              <Languages />
              {t.switchTo}
            </button>
            <button
              className="square"
              aria-label={t.toggleTheme}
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
                {t.back}
              </button>
              <div className="split">
                <h2>
                  {t.history}
                  <span className="accent">.</span>
                </h2>
                <button onClick={() => record([])} aria-label={t.clearHistory}>
                  <Trash2 />
                </button>
              </div>
              <p>{t.historyNote}</p>
              <div className="box">
                {records.length ? (
                  records.map((r, i) => (
                    <div key={i} className="file">
                      <b className="ellipsis">
                        {r.kind === "message"
                          ? t.messageSent
                          : (r.kind === "sent" ? t.sent : t.received) +
                            " · " +
                            (r.name || t.message)}
                      </b>
                      <small>{r.time.toLocaleTimeString(t.locale)}</small>
                    </div>
                  ))
                ) : (
                  <p>{t.historyEmpty}</p>
                )}
              </div>
            </section>
          ) : !key ? (
            <section className="prompt">
              <div className="device big">
                <ScanLine />
              </div>
              <h2>
                {t.connectTitle}
                <span className="accent">.</span>
              </h2>
              <p>{t.connectNote}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  join(code);
                }}
              >
                <input
                  aria-label={t.manualCode}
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
                  {waiting ? t.connecting : t.requestConnection}
                </button>
              </form>
            </section>
          ) : !state || !online ? (
            <section className="prompt">
              <div className="device big">
                <Wifi />
              </div>
              <h2>{t.connecting}</h2>
              <p>{t.connectingNote}</p>
            </section>
          ) : state.Code ? (
            <section className="pair">
              <div className="intro">
                <div className="eyebrow">
                  <Radio /> {t.pairing}
                </div>
                <h1>
                  {t.pairTitle[0]} <br />
                  {t.pairTitle[1]}
                  <span className="accent">.</span>
                </h1>
                <p>{state.Local ? t.pairLocal : t.pairLan}</p>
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
                    <img src={state.QR} className="wide" alt={t.qrAlt} />
                  </div>
                  <div className="code split">
                    <div>
                      <small>{t.manualCode}</small>
                      <div className="digits">{group(state.Code)}</div>
                    </div>
                    <button
                      className="square"
                      onClick={() => copy(state.Code)}
                      aria-label={t.copyCode}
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
              <h2>{state.Host ? t.allowTitle : t.waitingTitle}</h2>
              <p>{t.checkNote}</p>
              <div className="digits accent">{group(state.Check)}</div>
              <br />
              <div className="row">
                <button className="outline" onClick={() => act("reset")}>
                  <X />
                  {state.Host ? t.decline : t.cancel}
                </button>
                {state.Host && (
                  <button
                    className="primary"
                    onClick={() => act("approve", state.Check)}
                  >
                    <Check />
                    {t.allow}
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
                    <div className="eyebrow">{t.connected}</div>
                    <b>{remote}</b>
                  </div>
                </div>
                <button
                  className="outline"
                  aria-label={t.disconnect}
                  onClick={() => ask()}
                >
                  <Link2Off />
                  {t.disconnect}
                </button>
              </div>
              {state.Inbox?.length ? (
                <div className="box mb-6">
                  <div className="eyebrow">
                    <Inbox />
                    {t.inbox} · {state.Inbox.length}
                  </div>
                  <p className="note">{t.inboxNote}</p>
                  {state.Inbox.map((f) => (
                    <div key={f.ID} className="file">
                      <div className="grow">
                        <b>{f.Text ? t.message : f.Name}</b>
                        {f.Text ? (
                          <p className="message">{f.Text}</p>
                        ) : (
                          <p>{format(f.Size)}</p>
                        )}
                      </div>
                      {f.Text ? (
                        <button
                          aria-label={t.copyMessage}
                          onClick={() => copy(f.Text)}
                        >
                          <Copy />
                        </button>
                      ) : (
                        <form action="/save" method="post">
                          <input type="hidden" name="key" value={key} />
                          <input type="hidden" name="id" value={f.ID} />
                          <button className="primary" aria-label={t.save}>
                            <Download />
                            {t.save}
                          </button>
                        </form>
                      )}
                      <button
                        className="square"
                        aria-label={t.removeReceived}
                        onClick={() => ask(f.ID)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <h2>
                {sending ? t.sending : files.length ? t.ready : t.whatToSend}
              </h2>
              <p className="sub">
                {files.length
                  ? t.items(files.length) + " · " + format(total)
                  : t.sendTo(remote.toLowerCase())}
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
                        : t.calculating}
                    </span>
                  </div>
                  <button
                    className="outline mt-4"
                    onClick={() => upload.current?.abort()}
                  >
                    <X />
                    {t.cancel}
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
                          aria-label={t.remove}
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
                      {t.add}
                    </button>
                    <button className="primary" onClick={send}>
                      <Send />
                      {t.send}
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
                  <h3>{state.Host ? t.dropHere : t.pickOnPhone}</h3>
                  <p>{t.sizeNote}</p>
                  <div className="row">
                    <button
                      className="primary"
                      onClick={() => picker.current?.click()}
                    >
                      <Paperclip />
                      {t.chooseFiles}
                    </button>
                    <button
                      className="outline"
                      onClick={() => dialog.current?.showModal()}
                    >
                      <Type />
                      {t.sendText}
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
        <footer>{t.footer}</footer>
        <dialog ref={confirmation} aria-labelledby="confirm-title">
          <h3 id="confirm-title">
            {removeID ? t.removeTitle : t.disconnectTitle}
          </h3>
          <p className="sub">{removeID ? t.removeNote : t.disconnectNote}</p>
          <form method="dialog" className="row">
            <button autoFocus>{t.cancel}</button>
            <button
              className="primary"
              onClick={() => act(removeID ? "remove" : "reset", removeID)}
            >
              {t.confirm}
            </button>
          </form>
        </dialog>
        <dialog ref={dialog}>
          <div className="split">
            <h3>{t.sendText}</h3>
            <button
              aria-label={t.close}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <textarea placeholder={t.writeMessage} maxLength={5000} ref={input} />
          <button
            className="primary"
            onClick={async () => {
              const body = input.current!.value.trim();
              if (!body) return;
              try {
                await post("text", key, { text: body });
                log("message");
                input.current!.value = "";
                dialog.current?.close();
                toast(t.messageDone);
              } catch (e) {
                toast(explain(e));
              }
            }}
          >
            <Send />
            {t.sendMessage}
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
