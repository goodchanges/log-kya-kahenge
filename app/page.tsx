"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { asReply, requestFor, validateAnswer } from "../lib/reply";
import { Decor, Title, Truth } from "./Decoration";
import { advance, height, inside, newHall, route, washroom, width } from "../lib/hall";
import { draw, paintFloor } from "../lib/draw";
import { bua, dadi, endings, personalize, relatives, scripts, type Reply } from "../lib/relatives";
import { clock, newGame, reduceGame, settings, type Game, type GameEvent } from "../lib/rules";
import "./style.css";

const icons = {
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  arrow: <path d="M3 12h18m-7-7 7 7-7 7"/>,
  pointer: <path d="M4 3l16 10-7 1-3 7zM14 15l5 6"/>,
  phone: <path d="M5 3h4l1 5-2 2q2 5 6 6l2-2 5 1v4q0 2-2 2A17 17 0 0 1 3 5q0-2 2-2Z"/>,
  card: <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8m-8 5h5"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/></>,
  chat: <><path d="M4 17a9 9 0 1 1 4 3L3 21Z"/><path d="M8 12h.3m3.5 0h.3m3.5 0h.3"/></>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

function Controls() {
  return <div className="controls">
    <span><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>WASD</kbd></span>
    <b>◆</b><span><Icon name="pointer"/>Tap or click to move</span>
  </div>;
}

function Welcome({ enter }: { enter: (name: string) => void }) {
  return <main className="welcome">
    <Decor/>
    <div className="invitation">
      <div className="intro">
        <p className="eyebrow">A wedding survival game</p>
        <Title/>
        <p className="tagline">Dodge nosy relatives and runaway gossip to reach the paneer before <strong>10 PM.</strong></p>
        <form onSubmit={e => {
          e.preventDefault();
          enter(String(new FormData(e.currentTarget).get("name") ?? ""));
        }}>
          <label htmlFor="name">Your name</label>
          <div className="field"><Icon name="user"/>
            <input id="name" name="name" maxLength={20} placeholder="Beta" autoComplete="off"/>
          </div>
          <button className="primary">Enter the wedding <Icon name="arrow"/></button>
        </form>
      </div>
      <Truth/>
      <Controls/>
    </div>
  </main>;
}

function Lies({ game }: { game: Game }) {
  if (!game.readOut.length) return null;
  return <div className="charges">{game.readOut.map((lie, i) =>
    <div key={i}><span>{bua.read.replace("{claim}", () => lie.claim)}</span>
      <b>−{settings.buaPenalty}</b></div>)}</div>;
}

function Ending({ game, replay }: { game: Game; replay: () => void }) {
  const win = game.ending === "food";
  return <main className="ending">
    <Decor/>
    <section className="result paper">
      <p className="eyebrow">{win ? "Wedding survived" : game.ending === "clock" ? "Time’s up" : "Social battery empty"}</p>
      <h1>{endings[game.ending!]}</h1>
      {win && <p className="dadi"><strong>Dadi</strong> “{dadi.map(s => personalize(s, game.name)).join(" ")}”</p>}
      {!!game.readOut.length && <details open={!win}>
        <summary>Bua ji read out {game.readOut.length} {game.readOut.length === 1 ? "lie" : "lies"}</summary>
        <Lies game={game}/>
      </details>}
      {game.feedback && <p className="last">{game.feedback.effect}</p>}
      <div className="final-stats"><span>Battery left <b>{game.battery}</b></span><span>{clock(game.minute)}</span></div>
      <table>
        <thead><tr><th>What you said</th><th>What the family heard</th></tr></thead>
        <tbody>{game.rumours.map(post => <tr key={post.who}>
          <td><strong>To {relatives[post.who].name}</strong>
            {post.said.map((line, i) => <div key={i}>“{line}”</div>)}</td>
          <td>{personalize(post.rumour, game.name)}</td>
        </tr>)}</tbody>
      </table>
      <button className="primary" onClick={replay}>Play again <Icon name="arrow"/></button>
    </section>
  </main>;
}

function shuffled(choices: Reply[]) {
  const copy = [...choices];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function Feedback({ game }: { game: Game }) {
  const fb = game.feedback;
  if (!fb) return null;
  return <div className="feedback" role="status">
    <strong>{fb.effect}</strong> {personalize(fb.text, game.name)}
  </div>;
}

function dialogOpen() {
  return !!document.querySelector("dialog[open]");
}

function editing(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable ||
    !!target.closest("input, textarea, select, [role=textbox]"));
}

function ignoreShortcut(e: KeyboardEvent) {
  return e.isComposing || e.ctrlKey || e.metaKey || e.altKey || dialogOpen() ||
    editing(e.target) || editing(document.activeElement);
}

const thinking = {
  sharma: "Sharma Aunty adjusts her glasses...",
  verma: "Verma Uncle clears his throat...",
  pinky: "Pinky Didi scrolls through her contacts...",
  chacha: "Chacha ji checks the time in Toronto...",
  bua: "Bua ji checks the Family Group...",
};

function Conversation({ game, choose, submit, waiting }: {
  game: Game;
  choose: (r: Reply) => void;
  submit: (text: string) => Promise<boolean>;
  waiting: boolean;
}) {
  const talk = game.active!;
  const [draft, setDraft] = useState("");
  const [fallback, setFallback] = useState(false);
  const [options] = useState(() => shuffled(scripts[talk.topic].options));
  const input = useRef<HTMLInputElement>(null);
  const person = relatives[talk.who];
  const isBua = talk.who === "bua";
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!fallback) {
      if (window.matchMedia("(pointer: fine)").matches && !dialogOpen()) {
        input.current?.focus({ preventScroll: true });
      }
      return;
    }
    panel.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.repeat || ignoreShortcut(e)) return;
      if (/^[1-4]$/.test(e.key)) choose(options[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [options, choose, fallback, talk.turns]);

  async function sendDraft() {
    if (!draft.trim() || waiting || fallback) return;
    if (await submit(draft)) setDraft("");
    else setFallback(true);
  }

  return <section className="conversation paper" aria-label="Conversation" ref={panel} tabIndex={-1}>
    <div className="speaker"><span style={{ color: person.color }}>{person.name}</span>
      <small>{isBua ? "Final question" : `Reply ${talk.turns + 1} / ${settings.replyLimit}`}</small></div>
    {isBua && !talk.turns && <><p>{personalize(bua.intro, game.name)}</p><Lies game={game}/></>}
    <Feedback game={game}/>
    <h2>{personalize(talk.question, game.name)}</h2>
    {fallback ? <>
      <div className="backup" role="alert"><strong>Backup mode</strong>
        <span>The relatives' network is down (AI limit reached). Pick a reply instead</span>
      </div>
      <p className="unsent">Unsent draft · {draft}</p>
      <div className="choices">{options.map((o, i) =>
      <button key={o.tactic} onClick={() => choose(o)}><kbd>{i + 1}</kbd>{o.line}</button>)}</div>
    </> : <form className="reply-box" onSubmit={e => { e.preventDefault(); void sendDraft(); }}>
      <div className="composer">
        <input ref={input} aria-label="Your reply" value={draft} maxLength={200} autoComplete="off"
          placeholder="Type your reply…" onChange={e => setDraft(e.target.value)} readOnly={waiting}
          onKeyDown={e => {
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.repeat)) e.preventDefault();
          }}/>
        <button disabled={waiting || !draft.trim()} aria-label="Send reply">
          {waiting ? "…" : <>Send <Icon name="arrow"/></>}
        </button>
      </div>
      <div className="reply-hint" aria-live="polite">
        <span>{waiting ? thinking[talk.who] : "Enter to send · English or Hinglish"}</span>
        <span>{draft.length}/200</span>
      </div>
    </form>}
  </section>;
}

function LastWord({ game, dismiss }: { game: Game; dismiss: () => void }) {
  const post = game.rumours.at(-1)!;
  const feedback = game.feedback!;
  const person = relatives[post.who];
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { button.current?.focus({ preventScroll: true }); }, []);

  return <section className="conversation closing paper" aria-label="Last word" aria-live="polite">
    <div className="speaker">
      <span style={{ color: person.color }}>{person.name}</span>
      <small>Clock paused</small>
    </div>
    <h2>{personalize(feedback.text, game.name)}</h2>
    <strong className="closing-cost" role="status">{feedback.effect}</strong>
    <div className="last-post">
      <div><Icon name="chat"/>{person.name} in the Family Group</div>
      <p>{personalize(post.rumour, game.name)}</p>
    </div>
    <button ref={button} className="primary" onClick={dismiss}>Continue <Icon name="arrow"/></button>
  </section>;
}

function Group({ game }: { game: Game }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [game.rumours.length, game.active?.heard]);
  return <aside className="group">
    <h2><Icon name="chat"/>Family Group <span>{game.rumours.length}</span></h2>
    <div ref={list} role="log">
      {!game.rumours.length && <p className="empty">All quiet… for now.</p>}
      {game.rumours.map((p, i) => <div className="post" key={p.who}
        data-heard={i === game.rumours.length - 1 && p.rumour === game.active?.heard}>
        {i === game.rumours.length - 1 && p.rumour === game.active?.heard && <small>They heard this!</small>}
        <strong style={{ color: relatives[p.who].color }}>{relatives[p.who].name}</strong>
        {personalize(p.rumour, game.name)}
      </div>)}
    </div>
  </aside>;
}

type Session = {
  game: Game;
  hall: ReturnType<typeof newHall>;
  keys: Set<string>;
  closingLeft: number;
};

function Playing({ initial, replay }: { initial: Game; replay: () => void }) {
  const [session] = useState<Session>(() => ({ game: initial, hall: newHall(), keys: new Set(), closingLeft: 0 }));
  const [game, setGame] = useState(initial);
  const canvas = useRef<HTMLCanvasElement>(null);
  const truth = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");
  const pending = useRef<AbortController | null>(null);
  const [waiting, setWaiting] = useState(false);
  // The reducer has resolved the turn. Show the last line before resuming
  // the hall or revealing a terminal result, including the time charge.
  const [closingMinute, setClosingMinute] = useState<number | null>(null);
  const running = !game.ending || closingMinute !== null;

  function dismiss() {
    session.keys.clear();
    session.closingLeft = 0;
    setClosingMinute(null);
  }

  useEffect(() => () => pending.current?.abort(), []);

  async function submit(text: string) {
    const current = session.game;
    if (pending.current || !current.active) return true;
    const controller = new AbortController();
    pending.current = controller;
    setWaiting(true);
    const timer = window.setTimeout(() => controller.abort(), 22_000);
    try {
      const input = requestFor(current, text);
      const res = await fetch("/api/reply", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input), signal: controller.signal,
      });
      if (!res.ok) return false;
      const result = await res.json();
      const answer = result?.mode === "ai" && validateAnswer(result.answer, input);
      if (!answer || session.game.active !== current.active) return false;
      send({ type: "reply", reply: asReply(input, answer) });
      return true;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
      pending.current = null;
      setWaiting(false);
    }
  }

  function send(event: GameEvent) {
    if (session.closingLeft || (event.type === "phone" && pending.current)) return;
    session.keys.clear();
    const before = session.game;
    session.game = reduceGame(before, event);
    if (before.active && !session.game.active && session.game.rumours.length > before.rumours.length) {
      session.closingLeft = settings.closingSeconds;
      setClosingMinute(before.minute);
    }
    setGame(session.game);
  }

  useEffect(() => {
    if (!running) return;
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    const floor = document.createElement("canvas");
    floor.width = width;
    floor.height = height;
    paintFloor(floor.getContext("2d")!);
    const { keys, hall } = session;
    let last = performance.now(), id = 0, message = "";
    const dialog = truth.current!;
    const clear = () => { keys.clear(); last = performance.now(); };
    const focus = (e: FocusEvent) => {
      if (editing(e.target) || dialogOpen()) keys.clear();
    };
    const onKey = (e: KeyboardEvent) => {
      if (ignoreShortcut(e)) return;
      const key = e.key.toLowerCase();
      if (key === "t" && !e.repeat) { clear(); dialog.showModal(); return; }
      if (session.closingLeft) {
        if (key === "enter") {
          e.preventDefault();
          if (!e.repeat) dismiss();
        }
        return;
      }
      if (key === "f" && !e.repeat) { send({ type: "phone" }); return; }
      if (key.startsWith("arrow") || ["a", "d", "s", "w"].includes(key)) {
        e.preventDefault();
        if (!session.game.active && !hall.pursuing) keys.add(key);
      }
    };
    const release = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const down = (dir: string, key: string) => Number(keys.has("arrow" + dir) || keys.has(key));
    const tap = (e: PointerEvent) => {
      if (dialogOpen() || session.closingLeft || session.game.active || hall.pursuing || !session.game.met.length || !e.isPrimary) return;
      const rect = el.getBoundingClientRect();
      hall.path = route(hall.player, {
        x: (e.clientX - rect.left) * width / rect.width,
        y: (e.clientY - rect.top) * height / rect.height,
      });
    };
    const frame = (now: number) => {
      const dt = Math.max(0, now - last) / 1000;
      last = now;
      if (!document.hidden && !dialogOpen() && session.closingLeft) {
        session.closingLeft -= dt;
        if (session.closingLeft <= 0) dismiss();
      } else if (!document.hidden && !dialogOpen()) {
        const prev = session.game;
        const dir = { x: down("right", "d") - down("left", "a"), y: down("down", "s") - down("up", "w") };
        const next = advance(hall, prev, dir, dt);
        session.game = next;
        if (next.active !== prev.active || next.ending || next.feedback !== prev.feedback ||
            Math.floor(prev.minute) !== Math.floor(next.minute)) {
          if (next.active) keys.clear();
          setGame(next);
        }
        const hint = next.passedBua ? "Clock stopped! Walk to Dadi at the paneer counter." :
          hall.pursuing ? relatives[hall.pursuing.who].name + " spotted you!" :
          hall.search ? relatives[hall.search.guest.who].name + " is looking for you! Run or hide in the washroom." :
          inside(hall.player, washroom) ? "Hidden · " + Math.ceil(settings.washroomSeconds - hall.visit) + "s until someone knocks." :
          next.grace > 0 ? "Safe for " + Math.ceil(next.grace) + "s · Make your move!" :
          hall.cooldown > 0 ? "Knock, knock! Washroom available in " + Math.ceil(hall.cooldown) + "s." :
          next.minute < settings.openMinute ? "Explore the hall while the food is cooking." :
          "Food is ready! Reach the paneer on the right →";
        if (hint !== message) { message = hint; setStatus(hint); }
        draw(c, floor, hall, next);
      }
      id = requestAnimationFrame(frame);
    };
    document.addEventListener("focusin", focus);
    document.addEventListener("close", clear, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    el.addEventListener("pointerdown", tap);
    id = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("close", clear, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      el.removeEventListener("pointerdown", tap);
    };
  }, [session, running]);

  if (!running) return <Ending game={game} replay={replay}/>;
  const shownMinute = closingMinute ?? game.minute;
  return <main className="play">
    <header className="hud">
      <div className="clock-area">
        <div className="time"><Icon name="clock"/>{clock(shownMinute)}</div>
        <span className="food-time" aria-live="polite" aria-atomic="true" data-open={shownMinute >= settings.openMinute}>
          {shownMinute >= settings.openMinute ? "Food is open!" : "Food opens " + clock(settings.openMinute)}
        </span>
      </div>
      <div className="battery" aria-label={`Social battery ${game.battery}`}>
        <span>Social battery</span><meter min="0" max={settings.battery} low={25} high={60} optimum={100} value={game.battery}/>
        <b>{game.battery}</b>
      </div>
      <button onClick={() => { session.keys.clear(); truth.current?.showModal(); }}><Icon name="card"/>Truth card <kbd>T</kbd></button>
      <button className="call" onClick={() => send({ type: "phone" })}
        disabled={waiting || !game.active || !game.calls || game.active.who === "bua"}
        title="Leave this conversation for free. All sight cones grow by 25%.">
        <Icon name="phone"/>{game.calls ? "Fake call" : "Call used"} <kbd>F</kbd></button>
    </header>
    <div className="play-area">
      <div className="arena">
        <div className="hall">
          <canvas width={width} height={height} ref={canvas} aria-label="Wedding hall. Move with arrow keys, WASD or tap to walk right to Dadi."/>
        </div>
        {closingMinute !== null ? <LastWord game={game} dismiss={dismiss}/> : game.active ? <Conversation key={game.active.who} game={game} submit={submit} waiting={waiting}
          choose={reply => send({ type: "reply", reply })}/> :
          <div className="instructions"><strong>{status}</strong>
            {game.feedback && (game.feedback.text === bua.early || game.feedback.effect === "No cost") && <Feedback game={game}/>}
          </div>}
      </div>
      <Group game={game}/>
    </div>
    <Controls/>
    <TruthDialog dialog={truth}/>
  </main>;
}

function TruthDialog({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  return <dialog ref={dialog} aria-label="Your truth card">
    <Truth/>
    <button aria-label="Close truth card" onClick={() => dialog.current?.close()}><Icon name="close"/></button>
  </dialog>;
}

export default function Wedding() {
  const [initial, setInitial] = useState<Game | null>(null);
  return initial ? <Playing initial={initial} replay={() => setInitial(null)}/> :
    <Welcome enter={name => setInitial(newGame(name))}/>;
}
