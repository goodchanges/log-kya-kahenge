import { useEffect, useRef, useState } from "react";
import { portrait, type Face, type Mood } from "../lib/portraits";
import { relatives, type Speaker } from "../lib/relatives";
import type { Game } from "../lib/rules";

export function Portrait({ who, mood = "pleased" }: { who: Face; mood?: Mood }) {
  return <img className="portrait" src={portrait(who, mood)} width="128" height="140" alt="" draggable={false}/>;
}

export function expression(game: Game, who: Speaker): Mood {
  const last = game.replies.at(-1);
  if (!last || last.who !== who) return who === "bua" ? "suspicious" : "pleased";
  return last.mood ?? (last.tactic === "lie" ? "shocked" : last.tactic === "deflect" ? "suspicious" : "pleased");
}

function Header() {
  return <h2><svg viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="22" r="21" fill="#ffe3a2"/>
    <g stroke="#692834" strokeWidth="1.8" fill="#e97d35">
      <circle cx="12" cy="18" r="5"/><circle cx="32" cy="18" r="5"/>
      <path d="M4 31Q5 21 12 22Q20 23 20 31ZM24 31Q24 22 32 22Q39 22 40 31Z"/>
      <path d="M11 35Q11 22 22 22T33 35Z" fill="#b73240"/><circle cx="22" cy="15" r="7" fill="#ffc87c"/>
    </g></svg><span>Sharma Parivar <small>(47 members)</small></span></h2>;
}

function Messages({ game }: { game: Game }) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current!;
    const heard = el.querySelector<HTMLElement>('[data-heard="true"]');
    if (!heard) {
      el.scrollTop = el.scrollHeight;
      return;
    }
    // Only scroll the chat. scrollIntoView can also move the page.
    const post = heard.getBoundingClientRect();
    const log = el.getBoundingClientRect();
    if (post.bottom > log.bottom) el.scrollTop += post.bottom - log.bottom;
    else if (post.top < log.top) el.scrollTop += post.top - log.top;
  }, [game.rumours.length, game.active?.source]);
  return <div ref={list} role="log" aria-label="Family Group rumours" tabIndex={0}>
    {!game.rumours.length && <p className="empty">All quiet… for now.</p>}
    {game.rumours.map((p, i) => {
      const sender = relatives[p.who];
      const source = p.parent === undefined ? undefined : game.rumours[p.parent];
      const heard = i === game.active?.source;
      return <article className="post" key={i} data-heard={heard}>
        <Portrait who={p.who}/>
        <div className="bubble">
          <strong style={{ color: sender.color }}>{sender.name}</strong>
          {heard && <small>They heard this!</small>}
          {source && <blockquote>
            <strong>From {relatives[source.who].name}</strong>{source.rumour}
          </blockquote>}
          <p>{p.rumour}</p>
        </div>
      </article>;
    })}
  </div>;
}

export function Group({ game }: { game: Game }) {
  const chat = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const latest = game.rumours.at(-1);
  return <>
    {!open && <aside className="group" aria-label="Family Group"><Header/><Messages game={game}/></aside>}
    <button className="preview" aria-label="Open Sharma Parivar (47 members)" aria-haspopup="dialog"
      onClick={() => {
        setOpen(true);
        chat.current!.showModal();
      }}>
      {latest ? <Portrait who={latest.who}/> : <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
        <path d="M4 17a9 9 0 1 1 4 3L3 21Z" fill="none" stroke="currentColor" strokeWidth="2"/>
        <path d="M8 12h.3m3.5 0h.3m3.5 0h.3" strokeLinecap="round" stroke="currentColor" strokeWidth="2"/>
      </svg>}
      <span aria-live="polite" key={game.rumours.length}>{latest?.rumour ?? "Sharma Parivar (47 members)"}</span>
      <svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3L13 10L6 17" stroke="currentColor" fill="none" strokeWidth="2"/></svg>
    </button>
    <dialog className="chat-dialog" aria-label="Sharma Parivar (47 members)" ref={chat} onClose={() => setOpen(false)}>
      <section className="group"><Header/>
        <button aria-label="Close Family Group" onClick={() => chat.current?.close()}>
          <svg viewBox="0 0 20 20" className="icon" aria-hidden="true"><path d="M4 4L16 16M4 16L16 4" stroke="currentColor" strokeWidth="2"/></svg>
        </button>
        {open && <Messages game={game}/>}
      </section>
    </dialog>
  </>;
}
