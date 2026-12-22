import type { Speaker } from "./relatives";

export type Face = Speaker | "dadi";
export type Mood = "pleased" | "suspicious" | "shocked";

// Each cameo uses the same 128 by 140 drawing board, including the canvas sprites.
const ink = "#422235", gold = "#ffbf32", light = "#fff0a1", hair = "#352233";
const path = (d: string, fill = "none", stroke = ink, weight = 2.6) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, stroke = "none", w = 2.5) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const dot = (x: number, y: number, r: number, fill: string, stroke?: string) => oval(x, y, r, r, fill, stroke);
const pair = (draw: (x: number, sign: number) => string, offset: number) =>
  draw(64 - offset, -1) + draw(64 + offset, 1);
const marigold = (x: number, y: number) => `<g transform="translate(${x} ${y})">` +
  [0, 60, 120].map(a => `<ellipse rx="9" ry="4" transform="rotate(${a})" fill="#ffab15"/>`).join("") +
  dot(0, 0, 4, "#f05c21") + "</g>";

const styles = {
  sharma: { skin: "#ec9965", dress: "#c53345", hair, width: 38, length: 36 },
  verma: { skin: "#db8751", dress: "#306d90", hair: "#40323d", width: 35, length: 39 },
  pinky: { skin: "#ffb781", dress: "#d23876", hair: "#442638", width: 33, length: 36 },
  chacha: { skin: "#b96945", dress: "#f6bd44", hair, width: 36, length: 37 },
  bua: { skin: "#e18a58", dress: "#743153", hair: "#3b2639", width: 39, length: 37 },
  dadi: { skin: "#e89c6a", dress: "#238878", hair: "#ffefcd", width: 36, length: 36 },
};

function hairstyle(who: Face) {
  switch (who) {
    case "sharma": return oval(89, 24, 23, 19, hair, ink) + oval(64, 56, 44, 43, hair, ink);
    case "pinky": return path("M87 29C102 4 125 15 116 45Q111 59 122 72Q117 90 96 87L73 43Z", hair) +
      oval(64, 73, 42, 60, "#442638", ink) + path("M92 27Q103 21 108 35", "none", gold, 6);
    case "dadi": return oval(65, 20, 24, 16, "#c5b9aa", ink) + oval(64, 58, 42, 44, "#f9e9cc", ink);
    case "bua": return path("M15 90Q4 75 18 53C12 13 47 3 72 11C112 6 116 45 110 58Q125 82 104 104L26 110Z", hair);
    case "verma": return oval(64, 63, 41, 40, "#534149", ink);
    case "chacha": return oval(64, 57, 43, 47, "#145650", ink);
  }
}

function fringe(who: Face) {
  switch (who) {
    case "sharma": return path("M25 61Q14 18 62 14Q103 12 104 60Q90 50 77 30Q61 48 25 48Z", hair) +
      path("M34 36Q53 35 67 25M84 23Q96 31 99 42", "none", "#754656") +
      marigold(84, 17) + marigold(100, 23) + marigold(110, 37);
    case "pinky": return path("M29 73Q12 17 62 13Q102 10 103 59Q80 50 75 30Q46 44 31 66Z", "#442638") +
      path("M33 46Q48 28 66 24", "none", "#814555", 4) +
      path("M74 17L68 42", "none", gold, 3) + path("M68 37L74 44L66 51L61 43Z", gold, ink, 1.6) + dot(67, 44, 2.5, "#bd2154");
    case "verma": return path("M27 62Q18 44 31 29Q43 12 72 19L85 14Q85 25 73 28Q94 25 99 46L100 65L89 45Q80 39 76 30Q62 42 38 39Z", "#483340") +
      path("M29 55L34 43M95 54L91 44M44 31Q54 32 66 26", "none", "#b59987", 3);
    case "chacha": return path("M22 55Q13 13 54 9Q63 1 79 7Q113 12 106 54L65 39Z", "#167b78") +
      path("M25 32Q57 25 81 8Q103 13 105 24Q72 24 23 52Z", "#2c9b8c") +
      path("M34 17Q71 25 106 48L106 55L65 41L23 53M54 12Q78 19 99 32", "none", ink, 2.3) +
      path("M63 26L70 34L64 43L57 35Z", gold, ink, 2) + dot(64, 34, 3, "#d63746");
    case "bua": return path("M22 60Q12 14 56 13Q107 5 108 60Q92 54 84 33Q51 56 29 46Z", "#3b2639") +
      path("M28 37Q46 13 75 21Q54 40 32 40", "#76606a", "none") +
      path("M91 32L104 25M95 40L108 33", "none", gold, 3.2);
    case "dadi": return path("M24 60Q14 17 63 16Q113 14 103 61Q76 57 64 31Q52 56 24 60Z", "#ffefcd") +
      path("M29 47Q44 45 55 29M99 48Q82 41 75 28M45 19Q50 10 61 10", "none", "#b5a69c", 2.7);
  }
}

function costume(who: Face) {
  const { dress, skin } = styles[who];
  const base = path("M13 140Q12 108 39 103L53 98H75L91 103Q117 108 115 140Z", dress) +
    path("M52 90L51 103Q64 124 77 103L76 90Z", skin);
  if (who === "verma" || who === "chacha") return base +
    path("M14 139Q13 115 32 107L26 139M114 139Q115 115 96 107L102 139", "#fff3d6") +
    path("M40 103L47 96L64 107L81 96L88 103L64 118Z", "#fff4d4") +
    path("M64 117V140") + dot(69, 124, 2.6, gold) + dot(69, 134, 2.6, gold) +
    (who === "verma" ? path("M79 126H95L94 136H80Z", "#20436d") + path("M85 116V130", "none", gold, 3)
      : path("M40 101L52 106L44 140H27Z", "#15665e") + path("M45 108L38 139", "none", gold, 3));
  const border = who === "dadi" ? "#ffefc2" : who === "bua" ? "#e4712b" : who === "pinky" ? "#ff8f8c" : "#ffa625";
  return base + path("M40 104Q63 138 88 103", "none", gold, 4) + dot(63, 121, 4, light, "#9c4c2b") +
    path("M92 103Q73 123 31 138H72L106 112Q99 103 92 103Z", border) +
    path("M93 109Q81 121 48 136", "none", light, 3) +
    (who === "pinky" ? `<g transform="rotate(-12 24 110)">` +
      path("M14 84H34Q38 84 38 89V127H10V89Q10 84 14 84Z", "#ffb733") +
      dot(18, 92, 3, ink) + dot(26, 93, 2, "#fff6c5") + oval(16, 119, 8, 12, skin, ink) + "</g>" :
      who === "bua" ? path("M87 117V110C87 93 111 93 111 110V117", "none", ink, 5) +
      path("M80 113H116L122 138H75Z", "#9f3540") + path("M81 115L94 127H106L116 115", "#cd5941") +
      path("M95 123H103V131H95Z", gold, ink, 1.5) : "");
}

function expression(who: Face, mood: Mood) {
  const smile = mood === "pleased", surprise = mood === "shocked";
  const brow = surprise ? "M39 54Q46 47 55 52M73 52Q82 47 89 54" :
    smile ? "M39 57Q47 51 55 55M73 55Q81 51 89 57" : "M38 55Q45 49 54 52M73 59L89 54";
  const eyes = pair(x => oval(x, 66, surprise ? 6.4 : 5, surprise ? 8.4 : 6.3, "#fff5e5") +
    dot(x + (smile || surprise ? 0 : 1.5), 66, surprise ? 3.8 : 4.2, "#331e2b") +
    dot(x + 1.2, 64.5, 1.35, "white"), 16);
  const glasses = who === "verma" ? path("M30 59H59L58 70Q57 76 51 76H40Q33 76 32 69ZM69 59H98L96 70Q95 76 88 76H77Q70 76 69 69ZM59 63H69", "none", ink, 3.8) :
    who === "dadi" || who === "sharma" ? pair(x => dot(x, 67, 12, "none", ink), 16) +
    path("M60 66Q64 63 68 66M36 64L28 60M92 64L100 60") : "";
  const beard = who === "chacha" ? path("M28 65Q34 85 49 79Q64 75 79 79Q93 86 100 65Q106 104 64 112Q22 104 28 65Z", hair) : "";
  const mouth = surprise ? oval(64, 90, 5, 6.5, "#77273a", ink) :
    smile ? path("M54 86Q64 91 74 86Q64 103 54 86Z", "#fff5dc", ink, 2.2) : path("M57 91Q63 87 72 89");
  const moustache = who === "verma" || who === "chacha" ?
    path("M64 79C54 72 49 85 41 79Q46 92 64 83Q82 92 87 79C79 85 74 72 64 79Z", hair, ink, 1.7) :
    who === "pinky" ? "" : dot(64, 52, who === "bua" ? 5 : 3.5, "#af2034");
  return beard + path(brow, "none", who === "dadi" ? "#755761" : ink, who === "bua" ? 4 : 3) +
    eyes + glasses + path("M64 70L61 76L66 77", "none", "#9d4a35", 2) + mouth + moustache;
}

const cache = new Map<string, string>();
export function portrait(who: Face, mood: Mood = "pleased") {
  const key = who + mood;
  const existing = cache.get(key);
  if (existing) return existing;
  const { skin, length, width } = styles[who];
  const jewels = who === "verma" || who === "chacha" ? "" :
    pair(x => dot(x, 78, 4, gold, ink) + oval(x, 86, 5.5, 6, light, ink) + dot(x, 86, 3, gold), width + 1);
  const body = hairstyle(who) + costume(who) +
    pair(x => oval(x, 68, 7, 9, skin, ink), width) + oval(64, 66, width, length, skin, ink) +
    pair(x => oval(x, 78, 7, 4, "#d4534566"), 24) + fringe(who) + jewels + expression(who, mood);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="280" viewBox="0 0 128 140" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  cache.set(key, src);
  return src;
}
