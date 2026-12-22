import { type ReactNode } from "react";
import { topics, truth, type Topic } from "../lib/relatives";

export function Flower({ x = 0, y = 0, scale = 1, red = false }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {Array.from({ length: 10 }, (_, i) =>
      <ellipse key={i} cy="-9" rx="6.3" ry="9.7" transform={`rotate(${i * 36})`}
        fill={red ? i % 2 ? "#d53c28" : "#ed5032" : i % 2 ? "#ffb314" : "#ff9416"}/>)}
    <circle r="10" fill={red ? "#ad222b" : "#eb5717"}/>
    {Array.from({ length: 8 }, (_, i) =>
      <circle key={i} cy="-7" r="2.6" fill={red ? "#ffad1b" : "#ffb217"} transform={`rotate(${45 * i})`}/>)}
    <circle r="4.7" fill="#ffdc55"/>
  </g>;
}

function Bells({ x, length }: { x: number; length: number }) {
  return <g transform={`translate(${x} 0)`}>
    <path d={`M0 0V${length}`} stroke="#bd6223" strokeWidth="2"/>
    {[0, 1, 2].map(i => <circle key={i} cy={length - 17 - 9 * i} r="3" fill="#cb6522"/>)}
    <Flower y={length - 42} scale={0.61} red/>
    <g transform={`translate(0 ${length})`}>
      <circle cy="18" r="5" fill="#a8451b"/>
      <path d="M-17 16Q-10 10 -11 3C-11 -13 11 -13 11 3Q10 10 17 16Z" fill="#ffb91b" stroke="#c96a11" strokeWidth="2"/>
      <path d="M-11 7H11M-16 14H16" stroke="#e67e16" strokeWidth="3"/>
      <path d="M-6 4Q-6 -1 -3 -3" stroke="#ffe794" strokeWidth="3" strokeLinecap="round"/>
    </g>
  </g>;
}

export function Decor() {
  return <div className="decoration" aria-hidden="true">
    <svg viewBox="0 0 1440 176" className="toran">
      <defs>
        <g id="swag">
          {Array.from({ length: 9 }, (_, i) => {
            const x = 20 + i * 40, y = 60 - ((x - 180) / 22) ** 2;
            return <g key={i} transform={`translate(${x} ${y}) rotate(${(180 - x) / 5})`}>
              <path d="M0 -8Q-20 9 0 39Q20 9 0 -8" fill="#24624a"/>
              <path d="M0 -6V36Q19 9 0 -6" fill="#44804b"/>
            </g>;
          })}
          {Array.from({ length: 19 }, (_, i) =>
            <Flower key={i} x={i * 20} y={54 - ((i * 20 - 180) / 22) ** 2} scale={0.79} red={i % 4 === 1}/>)}
          <path d="M0 -55Q180 112 360 -55" stroke="#bd6822" strokeWidth="2" fill="none"/>
          {Array.from({ length: 24 }, (_, i) =>
            <circle key={i} cx={i * 15} cy={28 - ((i * 15 - 180) / 20) ** 2} r="3.5" fill="#de8d23"/>)}
        </g>
      </defs>
      {[0, 360, 720, 1080].map(x => <use key={x} href="#swag" x={x}/>)}
      <Bells x={59} length={141}/><Bells x={105} length={112}/>
      <Bells x={1335} length={112}/><Bells x={1381} length={141}/>
      <Bells x={720} length={66}/>
    </svg>
    {["left", "right"].map(side => <svg className={"bouquet " + side} key={side} viewBox="0 0 252 258">
      {[-41, -12, 20, 49, 78, 97].map((angle, i) =>
        <g key={angle} transform={`translate(29 239) rotate(${angle}) scale(${i % 2 ? 1 : 0.83})`}>
          <path d="M0 0 Q55 -108 5 -215 Q-17 -104 0 0" fill={i % 2 ? "#27634d" : "#467646"}/>
          <path d="M0 0Q22 -105 5 -202" stroke="#94a553" strokeWidth="2" fill="none"/>
          {[0,1,2,3].map(j => <path key={j} d="M7 -60Q-30 -72 -27 -102Q6 -90 7 -60"
            transform={`translate(0 ${-30*j})`} fill={i % 2 ? "#4b8444" : "#1d5840"}/>)}
        </g>)}
      <Flower x={24} y={129} scale={2.1}/><Flower x={76} y={181} scale={2.75} red/>
      <Flower x={144} y={223} scale={2.2}/><Flower x={16} y={236} scale={3.3}/>
      <Flower x={87} y={248} scale={1.45}/><Flower x={22} y={71} scale={0.86} red/>
      <Flower x={199} y={244} scale={1} red/>
    </svg>)}
  </div>;
}

// Original block lettering on a 50 by 70 grid.
const letters: Record<string, string> = {
  L: "M2 0H21V54H48V70H2Z",
  O: "M10 0H40L49 9V61L40 70H10L1 61V9ZM20 16V54H30V16Z",
  G: "M10 0H40L49 9V25H30V16H20V54H31V44H25V31H49V61L40 70H10L1 61V9Z",
  K: "M1 0H20V27L31 0H51L35 33L51 70H30L20 42V70H1Z",
  Y: "M-2 0H18L25 24L33 0H52L34 44V70H16V44Z",
  A: "M9 0H41L51 70H32L31 58H19L18 70H-1ZM22 43H29L25 14Z",
  H: "M1 0H20V26H30V0H49V70H30V43H20V70H1Z",
  E: "M2 0H48V16H21V27H44V42H21V54H48V70H2Z",
  N: "M1 0H19L32 35L31 0H49V70H31L18 36L19 70H1Z",
  "?":"M9 0H39L48 9V32L34 43V48H16V36L29 25V16H19V25H1V9ZM16 53H34V70H16Z",
};

export function Title() {
  const line = (s: string, offset: number, gap: number) => [...s].map((ch, i) =>
    <path key={i} transform={`translate(${offset + gap*i})`} d={letters[ch]}/>);
  return <h1 className="logo" aria-label="Log Kya Kahenge?">
    <svg viewBox="0 0 458 177" aria-hidden="true">
      <defs>
        <g id="title" fillRule="evenodd" strokeLinejoin="round">
          <g transform="translate(0 5)">{line("LOG", 53, 54)}{line("KYA", 243, 54)}</g>
          <g transform="translate(0 87)">{line("KAHENGE?", 8, 56)}</g>
        </g>
      </defs>
      <use href="#title" y="9" stroke="#611c27" strokeWidth="5" fill="#611c27"/>
      <use href="#title" y="6" stroke="#611c27" strokeWidth="5" fill="#ffac1d"/>
      <use href="#title" y="3" stroke="#ffac1d" strokeWidth="2" fill="#ffac1d"/>
      <use href="#title" stroke="#721526" strokeWidth="4" fill="#de3729"/>
      <use href="#title" fill="#df3829"/>
      {[25, 427].map(x => <path key={x} transform={`translate(${x} 43)`}
        d="M0 -26Q4 0 19 0Q4 0 0 26Q-4 0 -19 0Q-4 0 0 -26" fill="#ffab16" stroke="#be5212" strokeWidth="1.5"/>)}
    </svg>
  </h1>;
}

const art: Record<Topic, ReactNode> = {
  job: <><path d="M15 15v-4q0-3 3-3h8q3 0 3 3v4" fill="none" strokeWidth="3"/>
    <rect x="4" y="14" width="36" height="24" rx="4" fill="#ba5634"/>
    <path d="M4 18q0-4 4-4h28q4 0 4 4v6Q22 31 4 24Z" fill="#ef8843"/>
    <rect x="19" y="23" width="6" height="8" rx="1" fill="#ffcd43"/></>,
  marks: <g transform="rotate(9 22 22)"><rect x="8" y="4" width="27" height="36" rx="3" fill="#fffced"/>
    <path d="M14 11h9m-9 6h15m-15 6h15" stroke="#265c69"/>
    <circle cx="29" cy="32" r="8" fill="#329480"/><path d="m25 32 3 3 5-6" fill="none" stroke="white"/></g>,
  marriage: <><path d="M22 39C-16 15 14 -4 22 13C30 -4 60 15 22 39Z" fill="#ee5249"/>
    <path d="M10 18Q10 13 15 13" fill="none" stroke="#fff5cd" strokeWidth="3"/></>,
  masters: <><path d="M10 20V31Q22 39 34 31V20" fill="#36807e"/>
    <path d="M2 17L22 7L42 17L22 27Z" fill="#256562"/>
    <path d="M22 17L37 23V33" fill="none" stroke="#eb871b" strokeWidth="2.5"/>
    <path d="m37 30-3 8h6Z" fill="#ffb624" stroke="#ca5c21"/></>,
};

export function Truth() {
  return <section className="truth" aria-label="Truth card">
    <div className="crest" aria-hidden="true"><svg viewBox="-21 -21 42 42"><Flower red/></svg></div>
    <h2>Your truth card</h2>
    <p>For tonight, this is your life. Say anything else and it's a lie.</p>
    <dl>{topics.map(t => <div key={t}>
      <svg aria-hidden="true" viewBox="0 0 44 44" fill="none" stroke="#522835" strokeWidth="2"
        strokeLinejoin="round" strokeLinecap="round">{art[t]}</svg>
      <div><dt>{truth[t][0]}</dt><dd>{truth[t][1]}</dd></div>
    </div>)}</dl>
    <div className="flourish" aria-hidden="true">✦ ◆ ✦</div>
  </section>;
}
