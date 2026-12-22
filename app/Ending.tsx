import { useEffect, useRef, useState } from "react";
import { clock, settings, type Game } from "../lib/rules";
import { bua, dadi, endings, relatives } from "../lib/relatives";
import { results, gossipText } from "../lib/results";
import { Decor, Flower } from "./Decoration";
import { Portrait } from "./Family";

export function Lies({ game }: { game: Game }) {
  if (!game.readOut.length) return null;
  return <div className="charges">{game.readOut.map((lie, i) =>
    <div key={i}><span>{bua.read.replace("{claim}", () => lie.claim)}</span>
      <b>−{settings.buaPenalty}</b></div>)}</div>;
}

function Thali() {
  return <svg className="thali" aria-hidden="true" viewBox="0 0 340 165" stroke="#562532" strokeLinejoin="round" strokeWidth="3">
    <path d="M45 24L90 42L64 87L23 62Z" fill="#238878"/>
    <path d="M295 24L250 42L276 87L317 62Z" fill="#238878"/>
    {[false, true].map((flip, i) => <g key={i} transform={flip ? "translate(340 0) scale(-1 1)" : ""}>
      <path d="M66 46L96 53L138 119Q113 144 70 100L40 74Z" fill="#eb9f6b"/>
      <path d="M66 30L34 80L24 74L56 24ZM74 35L43 85L36 81L68 31Z" fill="#ffbf32"/>
    </g>)}
    <ellipse cx="170" cy="92" rx="121" ry="57" fill="#af512c"/>
    <ellipse cx="170" cy="80" rx="126" ry="58" fill="#ffd566"/>
    <ellipse cx="170" cy="80" rx="116" ry="50" fill="#fff1b4" stroke="#c76c20"/>
    <path d="M76 93Q80 61 112 59Q146 49 172 94Q128 124 76 93Z" fill="#fffbee"/>
    {[0,1,2,3,4,5].map(n => <path key={n} d={`M${91+11*n} ${88 - (n % 3)*7}l4 3`} stroke="#c59150" strokeLinecap="round"/>)}
    <ellipse cx="220" cy="84" rx="54" ry="32" fill="#c76928"/>
    <ellipse cx="220" cy="74" rx="56" ry="32" fill="#ffd968"/>
    <ellipse cx="220" cy="74" rx="49" ry="25" fill="#dc5524" stroke="#a53524"/>
    {[[193,64],[213,83],[232,63],[251,77],[187,83]].map(([x,y],i) =>
      <rect key={i} x={x-8} y={y-6} width="17" height="13" rx="2" fill="#fff0b1" stroke="#a94023" strokeWidth="2" transform={`rotate(${i*30-20} ${x} ${y})`}/>)}
    <path d="M214 70Q196 46 219 61Q235 44 226 65Q219 75 214 70" fill="#369761" stroke="#1e5e38"/>
    {[111,148].map((x,i)=><circle key={x} cx={x} cy={42} r="20" fill={i ? "#bc512a" : "#fbc153"}/>)}
    <path d="M136 40Q143 28 152 33" stroke="#ffcd78" fill="none" strokeLinecap="round"/>
    <path d="M183 40Q164 20 179 4M211 34Q195 18 209 4" fill="none" stroke="#fffde2" strokeWidth="5" strokeLinecap="round"/>
    <path d="M18 136Q50 111 76 113Q94 111 100 137L113 163H6ZM322 136Q290 111 264 113Q246 111 240 137L227 163H334Z" fill="#e89463"/>
    <path d="M3 163L21 132L75 164M337 163L319 132L265 164" fill="#147168"/>
  </svg>;
}

function Dadi() {
  return <section className="dadi-moment" role="status">
    <div className="dadi-arch">
      <svg viewBox="0 0 320 260" aria-hidden="true">
        <path d="M15 260V159A145 145 0 0 1 305 159V260" fill="#932440" stroke="#e78e28" strokeWidth="5"/>
        {Array.from({ length: 19 }, (_, i) =>
          <Flower key={i} x={160 - 145 * Math.cos(i * Math.PI / 18)} y={159 - 145 * Math.sin(i * Math.PI / 18)} scale={.83} red={i%4 === 1}/>)}
      </svg>
      <Portrait who="dadi"/><Thali/>
    </div>
    <p className="eyebrow">Dadi</p><h1>{dadi}</h1>
  </section>;
}

export function Ending({ game, replay }: { game: Game; replay: () => void }) {
  const win = game.ending === "food";
  const [pause, setPause] = useState(win);
  const [copy, setCopy] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const { title, tip, lies } = results(game);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (!pause) { heading.current?.focus({ preventScroll: true }); return; }
    const timeout = window.setTimeout(() => setPause(false), 3000);
    return () => window.clearTimeout(timeout);
  }, [pause]);

  async function share() {
    const text = gossipText(game);
    try {
      await navigator.clipboard.writeText(text);
      setCopy("Copied!");
    } catch {
      setCopy("Select and copy the text below.");
    }
  }

  return <main className="ending">
    <Decor/>
    {pause ? <Dadi/> : <section className="result paper">
      <p className="eyebrow">{win ? "Wedding survived" : game.ending === "clock" ? "Time’s up" : "Social battery empty"}</p>
      <h1 tabIndex={-1} ref={heading}>{endings[game.ending!]}</h1>
      {win ? <p className="dadi"><strong>Dadi</strong> “{dadi}”</p> : <p className="tip">{tip}</p>}
      <table>
        <thead><tr><th>What you said</th><th>What the family heard</th></tr></thead>
        <tbody>{game.rumours.map(post => <tr key={post.who}>
          <td><strong><Portrait who={post.who}/>{relatives[post.who].name}</strong>
            {post.said.map((line, i) => <div key={i}>“{line}”</div>)}</td>
          <td>{post.rumour}</td>
        </tr>)}</tbody>
      </table>
      <div className="final-stats"><span>Battery left <b>{game.battery}</b></span><span>Lies told <b>{lies}</b></span><span>{clock(game.minute)}</span></div>
      {title && <h2 className="award"><svg viewBox="-22 -22 44 44" aria-hidden="true"><Flower/></svg>{title}
        <svg viewBox="-22 -22 44 44" aria-hidden="true"><Flower/></svg></h2>}
      {!!game.readOut.length && <details>
        <summary>Bua ji read out {game.readOut.length} {game.readOut.length === 1 ? "lie" : "lies"}</summary>
        <Lies game={game}/>
      </details>}
      <div className="result-actions">
        <button className="primary" onClick={replay}>Play again</button>
        <button className="copy" onClick={share}>
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="8" y="7" width="13" height="15" rx="2"/><path d="M16 5V2H3V17H6"/>
          </svg>Copy my family gossip</button>
      </div>
      <p className="copy-note" role="status">{copy}</p>
      {copy && copy !== "Copied!" && <textarea aria-label="Family gossip to copy" readOnly value={gossipText(game)} onFocus={e => e.target.select()}/>}
    </section>}
  </main>;
}
