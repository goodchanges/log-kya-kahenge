"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { asReply, requestFor, validateAnswer } from "../lib/reply";
import { Decor, Title, Truth } from "./Decoration";
import { advance, height, inside, newHall, route, washroom, width } from "../lib/hall";
import { draw, paintFloor, prepareHall } from "../lib/draw";
import { Group, Portrait, expression } from "./Family";
import { Lies, Ending } from "./Ending";
import { bua, personalize, relatives, scripts, type Reply } from "../lib/relatives";
import { clock, newGame, reduceGame, settings, type Game, type GameEvent } from "../lib/rules";
import { WeddingSounds } from "../lib/sounds";
import "./style.css";

const icons = {
  silent: <><path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6"/></>,
  sound: <><path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/></>,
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
  useEffect(() => { void prepareHall(); }, []);
  return <main className="welcome">
    <Decor/>
    <div className="invitation">
      <div className="intro">
        <p className="eyebrow">A wedding survival game</p>
        <Title/>
        <p className="tagline">Dodge nosy relatives and runaway gossip to reach the paneer on the right before <strong>10 PM.</strong></p>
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

function shuffled(choices: Reply[]) {
  const copy = [...choices];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function LieGuidance({ fact }: { fact?: string }) {
  if (!fact) return null;
  return <p className="lie-guidance">Your truth card says: {fact}<br/>Tell the truth later to clear it.</p>;
}

function Feedback({ game }: { game: Game }) {
  const fb = game.feedback;
  if (!fb) return null;
  return <div className="feedback" role="status">
    <strong>{fb.effect}</strong> {game.active ? fb.text : personalize(fb.text, game.name)}
    <LieGuidance fact={fb.firstLieFact}/>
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

function Conversation({ game, choose, submit, waitingMessage }: {
  game: Game;
  choose: (r: Reply) => void;
  submit: (text: string) => Promise<boolean>;
  waitingMessage: string;
}) {
  const talk = game.active!;
  const waiting = !!waitingMessage;
  const [draft, setDraft] = useState("");
  const [fallback, setFallback] = useState(false);
  const [options] = useState(() => shuffled(scripts[talk.topic].options));
  const input = useRef<HTMLInputElement>(null);
  const person = relatives[talk.who];
  const isBua = talk.who === "bua";
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!fallback) {
      panel.current?.scrollIntoView({ block: "nearest" });
      if (window.matchMedia("(pointer: fine)").matches && !dialogOpen()) {
        input.current?.focus({ preventScroll: true });
      }
      return;
    }
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
    const key = (e: KeyboardEvent) => {
      if (e.repeat || ignoreShortcut(e)) return;
      if (/^[1-4]$/.test(e.key)) choose(options[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [options, choose, fallback, talk.turns]);

  useEffect(() => {
    const field = input.current, viewport = window.visualViewport;
    if (!field || !viewport) return;
    const fit = () => {
      if (document.activeElement !== field) return;
      const keyboard = Math.max(0, window.innerHeight - viewport.height);
      panel.current?.style.setProperty("--keyboard", keyboard + "px");
      const bounds = field.getBoundingClientRect();
      if (bounds.bottom + 12 > viewport.height + viewport.offsetTop || bounds.top < viewport.offsetTop)
        field.scrollIntoView({ block: "center" });
    };
    const reset = () => panel.current?.style.removeProperty("--keyboard");
    field.addEventListener("focus", fit);
    field.addEventListener("blur", reset);
    viewport.addEventListener("resize", fit);
    return () => {
      field.removeEventListener("focus", fit);
      field.removeEventListener("blur", reset);
      viewport.removeEventListener("resize", fit);
    };
  }, [fallback]);

  async function sendDraft() {
    if (!draft.trim() || waiting || fallback) return;
    if (await submit(draft)) setDraft("");
    else setFallback(true);
  }

  return <section className="conversation paper" aria-label="Conversation" ref={panel} tabIndex={-1}>
    <div className="speaker"><Portrait who={talk.who} mood={expression(game, talk.who)}/><span style={{ color: person.color }}>{person.name}</span>
      <small>{isBua ? "Final question" : `Reply ${talk.turns + 1} / ${settings.replyLimit}`}</small></div>
    {isBua && !talk.turns && <><p>{personalize(bua.intro, game.name)}</p><Lies game={game}/></>}
    <Feedback game={game}/>
    <h2 id="question">{talk.question}</h2>
    {fallback ? <>
      <div className="backup" role="alert"><strong>Backup mode</strong>
        <span>No answer yet. Pick a written reply to keep playing.</span>
      </div>
      <p className="unsent">Unsent draft · {draft}</p>
      <div className="choices">{options.map((o, i) =>
      <button key={o.tactic} onClick={() => choose(o)}><kbd>{i + 1}</kbd>{o.line}</button>)}</div>
    </> : <form className="reply-box" onSubmit={e => { e.preventDefault(); void sendDraft(); }}>
      <div className="composer">
        <input ref={input} aria-label="Your reply" aria-describedby="question" value={draft} maxLength={200} autoComplete="off"
          placeholder="Type your reply…" onChange={e => setDraft(e.target.value)} readOnly={waiting}
          onKeyDown={e => {
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.repeat)) e.preventDefault();
          }}/>
        <button disabled={waiting || !draft.trim()} aria-label="Send reply">
          {waiting ? "…" : <>Send <Icon name="arrow"/></>}
        </button>
      </div>
      <div className="reply-hint" aria-live="polite">
        <span>{waitingMessage || "Enter to send · English or Hinglish"}</span>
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
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    button.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return <section className="conversation closing paper" aria-label="Last word" aria-live="polite">
    <div className="speaker">
      <Portrait who={post.who} mood={expression(game, post.who)}/>
      <span style={{ color: person.color }}>{person.name}</span>
      <small>Clock paused</small>
    </div>
    <h2>{feedback.text}</h2>
    <strong className="closing-cost" role="status">{feedback.effect}</strong>
    <LieGuidance fact={feedback.firstLieFact}/>
    <div className="last-post">
      <div><Icon name="chat"/>{person.name} in the Family Group</div>
      <p>{post.rumour}</p>
    </div>
    <button ref={button} className="primary" onClick={dismiss}>Continue <Icon name="arrow"/></button>
  </section>;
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
  const [sounds] = useState(() => new WeddingSounds());
  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => () => sounds.close(), [sounds]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const truth = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");
  const pending = useRef<AbortController | null>(null);
  const [waitingMessage, setWaitingMessage] = useState("");
  // The reducer has resolved the turn. Show the last line before resuming
  // the hall or revealing a terminal result, including the time charge.
  const [closingMinute, setClosingMinute] = useState<number | null>(null);
  const running = !game.ending || closingMinute !== null;

  function dismiss() {
    if (window.innerWidth <= 930) window.scrollTo(0, 0);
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
    setWaitingMessage(thinking[current.active.who]);
    const slow = window.setTimeout(() => setWaitingMessage("Still thinking… Written replies coming soon."), 4_000);
    const timer = window.setTimeout(() => controller.abort(), 12_000);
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
      window.clearTimeout(slow);
      window.clearTimeout(timer);
      pending.current = null;
      setWaitingMessage("");
    }
  }

  function send(event: GameEvent) {
    if (session.closingLeft || (event.type === "phone" && pending.current)) return;
    session.keys.clear();
    const before = session.game;
    session.game = reduceGame(before, event);
    if (before.active && !session.game.active && session.game.rumours.length > before.rumours.length) {
      sounds.play("rumour");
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
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let small = false, ready = false, disposed = false, buaStep = 0;
    const paint = () => {
      if (disposed || !ready) return;
      small = el.clientWidth < 700;
      const scale = Math.min(2, Math.max(1, Math.ceil(devicePixelRatio * el.clientWidth / width)));
      el.width = floor.width = width * scale;
      el.height = floor.height = height * scale;
      const bg = floor.getContext("2d")!;
      bg.scale(scale, scale);
      c.setTransform(scale, 0, 0, scale, 0, 0);
      paintFloor(bg, small);
      draw(c, floor, session.hall, session.game, small, buaStep);
    };
    const watch = new ResizeObserver(paint);
    watch.observe(el);
    void prepareHall().then(() => { ready = true; paint(); });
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
        if (key === "enter" && !(e.target instanceof HTMLButtonElement && e.target.closest(".hud, .preview"))) {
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
        const approaching = hall.pursuing;
        const next = advance(hall, prev, dir, dt);
        if (!approaching && (hall.pursuing || (!prev.active && next.active))) sounds.play("spotted");
        if (next.ending === "food" && !prev.ending) sounds.play("win");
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
          next.minute < settings.openMinute ? "Dodge the golden cones until the food opens." :
          "Food is ready! Reach the paneer on the right →";
        if (hint !== message) { message = hint; setStatus(hint); }
        if (next.passedBua) buaStep = motion.matches ? 1 : Math.min(1, buaStep + dt * 2.5);
        if (ready && !prev.active) draw(c, floor, hall, next, small, buaStep);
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
      disposed = true;
      watch.disconnect();
      cancelAnimationFrame(id);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("close", clear, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      el.removeEventListener("pointerdown", tap);
    };
  }, [session, running, sounds]);

  if (!running) return <Ending game={game} replay={replay}/>;
  const shownMinute = closingMinute ?? game.minute;
  return <main className="play">
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {game.active ? relatives[game.active.who].name + ". " + game.active.question : ""}
    </div>
    <header className="hud">
      <div className="clock-area">
        <div className="time"><Icon name="clock"/>{clock(shownMinute)}</div>
        <span className="food-time" aria-live="polite" aria-atomic="true" data-open={shownMinute >= settings.openMinute}>
          {shownMinute >= settings.openMinute ? "Food is open!" : "Food opens " + clock(settings.openMinute)}
        </span>
      </div>
      <div className="battery" aria-label={`Social battery ${game.battery}`}>
        <span><span className="social">Social </span>Battery</span><meter aria-label="Social battery" min="0" max={settings.battery} low={25} high={60} optimum={100} value={game.battery}/>
        <b>{game.battery}</b>
      </div>
      <button onClick={() => { session.keys.clear(); truth.current?.showModal(); }}><Icon name="card"/>Truth card <kbd>T</kbd></button>
      <button className="call" onClick={() => send({ type: "phone" })}
        disabled={!!waitingMessage || !game.active || !game.calls || game.active.who === "bua"}
        title="Leave this conversation for free. All sight cones grow by 25%.">
        <Icon name="phone"/>{game.calls ? "Fake call" : "Call used"} <kbd>F</kbd></button>
      <button className="sound" aria-label="Sound" aria-pressed={soundOn}
        title={soundOn ? "Mute sound" : "Turn sound on"} onClick={() => setSoundOn(sounds.toggle())}>
        <Icon name={soundOn ? "sound" : "silent"}/><span>Sound {soundOn ? "on" : "off"}</span>
      </button>
    </header>
    <div className="play-area">
      <div className="arena">
        <div className="hall">
          <canvas width={width} height={height} ref={canvas} aria-label="Wedding hall. Move with arrow keys, WASD or tap to walk right to Dadi."/>
        </div>
        {closingMinute !== null ? <LastWord game={game} dismiss={dismiss}/> : game.active ? <Conversation key={game.active.who} game={game} submit={submit} waitingMessage={waitingMessage}
          choose={reply => send({ type: "reply", reply })}/> :
          <div className="instructions"><strong>{status}</strong>
            {game.feedback && (game.feedback.text === bua.early || game.feedback.effect === "No cost") && <Feedback game={game}/>}
          </div>}
      </div>
      <Group game={game}/>
    </div>
    <div className="directions"><Controls/><span>Stay out of sight. Reach the food on the right.</span></div>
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
