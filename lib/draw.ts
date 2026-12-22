import { height, inside, stage, tables, walls, washroom, width, ray, type Hall } from "./hall";
import { portrait, type Face, type Mood } from "./portraits";
import { relatives } from "./relatives";
import { settings, sightMultiplier, type Game } from "./rules";

const lightGold = "#fff0ad";
const ink = "#551c32", gold = "#ffb429", cream = "#fff6d8", leaf = "#125f52";
type Brush = CanvasRenderingContext2D;

let textFont: string, displayFont: string;
const sprites = new Map<string, HTMLImageElement>();
let ready: Promise<unknown> | undefined;

export function prepareHall() {
  if (ready) return ready;
  const root = getComputedStyle(document.documentElement);
  textFont = root.getPropertyValue("--text");
  displayFont = root.getPropertyValue("--display");
  const loading: Promise<unknown>[] = [textFont, displayFont].map(f => document.fonts.load("800 20px " + f));
  for (const who of Object.keys(relatives) as Face[]) {
    for (const mood of ["pleased", "suspicious", "shocked"] as const) {
      const img = new Image();
      img.src = portrait(who, mood);
      sprites.set(who + mood, img);
      loading.push(img.decode());
    }
  }
  ready = Promise.all(loading);
  return ready;
}

function box(c: Brush, x: number, y: number, w: number, h: number, r: number, color: string, stroke?: string) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.stroke();
  }
}

function dot(c: Brush, x: number, y: number, radius: number, color: string) {
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function label(c: Brush, text: string, x: number, y: number, size: number, color: string, display = false) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "800 " + size + "px " + (display ? displayFont : textFont);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function flower(c: Brush, x: number, y: number, r: number) {
  for (let i = 0; i < 8; i++) {
    const t = i * Math.PI / 4;
    dot(c, x + r * Math.cos(t), y + r * Math.sin(t), r * 0.72, i % 2 ? "#f06a27" : gold);
  }
  dot(c, x, y, r * 0.65, "#fff2aa");
}

function arch(c: Brush, x: number, y: number, r: number, color: string, line: number) {
  c.beginPath();
  c.arc(x, y, r, Math.PI, Math.PI * 2);
  c.strokeStyle = color;
  c.lineWidth = line;
  c.stroke();
}

function wedding(c: Brush) {
  // A garlanded couple beneath a golden arch on a raised, skirted stage.
  const { x, w, h } = stage;
  box(c, x, 0, w, h + 5, 11, "#8d472e");
  box(c, x, -9, w, h + 9, 11, "#932440", ink);
  box(c, x + 7, -10, w - 14, h, 8, "#c33c4d", "#ffc571");
  for (let i = x + 20; i < x + w; i += 20) box(c, i, 0, 5, 90, 2, "#a92342");
  c.save();
  c.beginPath();
  c.rect(x, 0, w, h - 6);
  c.clip();
  dot(c, 473, 69, 64, gold);
  dot(c, 473, 69, 59, "#fff0bb");
  box(c, 391, 63, 164, 33, 14, "#af2037", gold);
  for (const side of [-1, 1]) {
    const cx = 473 + 120 * side;
    for (const dx of [-14, 0, 14]) {
      box(c, cx + dx, 0, 2, 65, 0, gold);
      for (let i = 0; i < 3; i++) flower(c, cx + dx, 18 + i * 17 - Math.abs(dx) / 2, 4.3);
    }
    box(c, cx - 13, 70, 26, 21, 6, gold, ink);
    for (let j = -1; j <= 1; j++) flower(c, cx + j * 12, 62 + Math.abs(j * 7), 8);
    const x = 473 + side * 23, bride = side === -1;
    if (bride) { dot(c, x, 51, 24, "#b42140"); dot(c, x, 51, 22, gold); }
    box(c, x - 23, 60, 46, 34, 14, bride ? "#cb2741" : "#fff0ba", ink);
    dot(c, x, 46, 18, "#3a1826");
    dot(c, x, 49, 15, bride ? "#e99a63" : "#bd7149");
    if (bride) {
      arch(c, x, 48, 19, "#c62739", 6);
      dot(c, x, 39, 4, gold);
      dot(c, x, 43, 1.5, "#9b1d34");
    } else {
      box(c, x - 19, 26, 38, 15, 6, "#c62739", ink);
      box(c, x - 18, 34, 36, 3, 1, gold);
      dot(c, x + 6, 32, 5, lightGold);
    }
    for (const dx of [-6, 6]) dot(c, x + dx, 49, 1.9, ink);
    c.beginPath(); c.arc(x, 51, 5, .3, 2.9); c.lineWidth = 1.8; c.strokeStyle = ink; c.stroke();
    for (let j = -3; j <= 3; j++) dot(c, x + j * 4, 83 - 1.7 * j * j, 3.8, j % 2 ? "#ec6024" : "#ffdc53");
  }
  c.restore();
  box(c, x + 1, 92, w - 2, 9, 3, "#ffc76c", ink);
  for (let i = 0; i < 21; i++) {
    if (i < 7 || i > 13) flower(c, 332 + 14.1 * i, 6 + Math.sin(i * Math.PI / 7) ** 2 * 10, 5.2);
  }
}

// Seated guests stay inside the solid table footprints.
function seated(c: Brush, x: number, y: number, index: number) {
  const jacket = ["#259091", "#b35248", "#6179a4", "#b45a84"][index];
  box(c, x - 18, y - 7, 36, 24, 9, jacket, ink);
  box(c, x - 3, y + 6, 6, 10, 1, "#fff2bc");
  dot(c, x, y - 4, 13, ink);
  dot(c, x, y - 1, 10.5, index % 2 ? "#c87951" : "#ffb87a");
  if (index % 2) dot(c, x + 7, y - 14, 7, ink);
  else box(c, x - 12, y - 13, 24, 7, 3, "#ee9139", ink);
  for (const dx of [-4, 4]) dot(c, x + dx, y - 1, 1.4, ink);
  box(c, x - 2, y + 3, 4, 2, 1, ink);
}

// Paint the stationary part once. Everything is drawn in 960 x 600 hall units.
export function paintFloor(c: Brush, small: boolean) {
  box(c, 0, 0, width, height, 0, "#ffe5b9");
  for (let y = 0; y <= height; y += 40) {
    for (let x = 0; x <= width; x += 40) {
      if ((x + y) % 80) box(c, x, y, 40, 40, 0, "#ffebc9");
      dot(c, x, y, 2, "#efc58f");
    }
  }
  box(c, 0, 248, width, 104, 0, "#dc6655");
  for (const y of [254, 346]) {
    box(c, 0, y - 1, width, 2, 0, "#ffc87c");
    for (let x = 8; x < width; x += 16) dot(c, x, y === 254 ? y + 6 : y - 6, 1.5, "#ffe9ad");
  }
  for (let x = 135; x < 790; x += 116) {
    for (let dx = 0; dx < 20; dx += 10) {
      c.beginPath(); c.moveTo(x + dx, 292); c.lineTo(x + dx + 7, 300); c.lineTo(x + dx, 308);
      c.strokeStyle = "#ffbf8d"; c.lineWidth = 4; c.stroke();
    }
  }
  wedding(c);
  for (const [index, { x, y, w, h }] of tables.entries()) {
    for (const dx of [25, 71]) {
      for (const dy of [-4, h - 11]) box(c, x + dx, y + dy, 19, 16, 5, "#955242", ink);
    }
    box(c, x, y + 4, w, h, 12, "#bb6842", ink);
    box(c, x, y, w, h, 12, "#fff9df", "#853f32");
    box(c, x + 44, y + 1, 27, h - 2, 2, "#eb876a");
    for (const dx of [24, 91]) for (const dy of [22, 64]) {
      dot(c, x + dx, y + dy, 12, "#eabcd0");
      dot(c, x + dx, y + dy, 10, "#fff");
      dot(c, x + dx, y + dy, 7, "#f8dfac");
    }
    flower(c, x + 57, y + 43, 10);
    seated(c, x + (index % 2 ? 24 : 91), y + 17, index);
  }

  box(c, washroom.x - 5, washroom.y, washroom.w + 5, washroom.h + 5, 18, "#b2dec7", leaf);
  if (small) label(c, "Hide", 81, 538, 46, ink, true);
  else {
    label(c, "Washroom", 81, 511, 21, ink, true);
    label(c, "SAFE ZONE", 81, 540, 16, ink);
  }
  for (const wall of walls) {
    box(c, wall.x, wall.y, wall.w + 4, wall.h, 8, "#8a293e", ink);
    box(c, wall.x + 9, wall.y + 9, wall.w - 18, wall.h - 18, 8, "#fff6d5", gold);
    for (let i = 0; i < 3; i++) {
      const y = wall.y + 51 + 61 * i;
      dot(c, 884, y, 29, "#ac6850");
      dot(c, 884, y, 26, "#ffc666");
      dot(c, 884, y, 23, ["#ce5b25", "#528448", "#da7e34"][i]);
      for (const [x, dy] of [[875, -6], [889, -10], [879, 8], [894, 4]]) {
        box(c, x - 4, y + dy - 4, 9, 9, 2, "#fff2ac");
      }
    }
  }
  box(c, 812, 195, 148, 36, 8, leaf);
  if (small) {
    box(c, 812, 165, 148, 65, 9, leaf);
    label(c, "Food", 887, 199, 46, cream, true);
  } else {
    label(c, "Paneer", 887, 213, 23, cream, true);
    label(c, "ENTRANCE", 65, 223, 17, ink);
  }
}

function person(c: Brush, x: number, y: number, who: Face | "you", small: boolean, met = false, mood: Mood = "pleased") {
  const player = who === "you";
  const color = player ? gold : relatives[who].color;
  const size = small ? 74 : 56;
  box(c, x - 21, y + 12, 42, 12, 6, "#70273845");
  if (player) {
    dot(c, x, y, small ? 31 : 24, ink);
    dot(c, x, y, small ? 28 : 22, "#fff9da");
    dot(c, x, y, small ? 24 : 19, "#07786d");
    dot(c, x, y - 5, 14, "#422235");
    dot(c, x, y - 2, 11, "#f7ab72");
    for (const dx of [-4, 4]) dot(c, x + dx, y - 3, 1.8, ink);
    c.beginPath(); c.arc(x, y - 1, 5, .25, 2.9); c.lineWidth = 1.7; c.strokeStyle = ink; c.stroke();
  } else {
    const image = sprites.get(who + mood)!;
    const cx = Math.max(size / 2, Math.min(width - size / 2, x));
    const cy = Math.max(size * .65, Math.min(height - size * .44, y));
    c.drawImage(image, cx - size * .5, cy - size * .65, size, size * 1.09);
  }
  if (met) {
    dot(c, x + 19, y - 16, 12, leaf);
    c.beginPath(); c.moveTo(x + 13, y - 16); c.lineTo(x + 18, y - 11); c.lineTo(x + 25, y - 21);
    c.strokeStyle = "white"; c.lineWidth = 3; c.stroke();
  }
  if (met || (small && !player)) return;
  const caption = player ? "You" : relatives[who].name;
  const fontSize = small ? 46 : 17;
  c.font = "800 " + fontSize + "px " + textFont;
  const w = c.measureText(caption).width + 18;
  const cx = Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, x));
  const below = y < 66 || (player && y < height - 60) || who === "bua";
  const cy = small ? (y > 506 ? y - 69 : y + 69) : below ? y + 43 : y - 51;
  box(c, cx - w / 2, cy - fontSize * .77, w, fontSize * 1.54, 10, color, player ? ink : cream);
  label(c, caption, cx, cy + 1, fontSize, player ? ink : "#fff");
}

export function draw(c: Brush, floor: HTMLCanvasElement, h: Hall, game: Game, small: boolean, step: number) {
  c.drawImage(floor, 0, 0, width, height);
  if (h.cooldown > 0) {
    box(c, 7, 513, 150, 54, 6, ink);
    label(c, (small ? "" : "KNOCK!  ") + Math.ceil(h.cooldown) + "s", 82, 540, small ? 46 : 16, cream);
  }
  const protectedNow = game.grace > 0 || inside(h.player, washroom);
  if (!game.passedBua) {
    for (const g of h.guests) {
      if (game.met.includes(g.who) || h.pursuing === g || h.search?.guest === g || h.returning === g) continue;
      c.beginPath();
      c.moveTo(g.x, g.y);
      for (let i = -36; i <= 36; i++) {
        const end = ray(g, g.facing + settings.halfAngle * i / 36, settings.sight * sightMultiplier(game));
        c.lineTo(end.x, end.y);
      }
      c.closePath();
      c.fillStyle = protectedNow ? "#fff6c94d" : "#ffcf3a9c";
      c.fill();
      c.lineWidth = small ? 8 : 4;
      c.strokeStyle = "#fff6cf";
      c.stroke();
      c.lineWidth = small ? 4 : 2.4;
      c.strokeStyle = protectedNow ? "#78523b" : "#822032";
      if (protectedNow) c.setLineDash([7, 6]);
      c.stroke();
      c.setLineDash([]);
    }
  }
  const goal = h.path.at(-1);
  if (goal) {
    dot(c, goal.x, goal.y, 10, leaf);
    dot(c, goal.x, goal.y, 6, cream);
  }
  for (const g of h.guests) {
    const alert = h.pursuing === g || h.search?.guest === g;
    person(c, g.x, g.y, g.who, small, game.met.includes(g.who) && game.active?.who !== g.who, alert ? "suspicious" : "pleased");
    if (alert) {
      dot(c, g.x + 24, g.y - 18, small ? 24 : 12, gold);
      label(c, "!", g.x + 24, g.y - 17, small ? 46 : 20, ink);
    }
  }
  person(c, 807, 300 + 135 * step, "bua", small, game.passedBua, game.passedBua ? "pleased" : "suspicious");
  person(c, 917, 309, "dadi", small);
  if (protectedNow) dot(c, h.player.x, h.player.y, small ? 40 : 30, "#159c968f");
  person(c, h.player.x, h.player.y, "you", small);
}
