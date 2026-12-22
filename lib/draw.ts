import { height, inside, stage, tables, walls, washroom, width, ray, type Hall } from "./hall";
import { relatives } from "./relatives";
import { settings, sightMultiplier, type Game } from "./rules";

const ink = "#551c32", gold = "#ffb429", cream = "#fff6d8", leaf = "#125f52";
type Brush = CanvasRenderingContext2D;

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

function label(c: Brush, text: string, x: number, y: number, size: number, color: string) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold " + size + "px Arial";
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

// Paint the stationary part once. Everything is drawn in 960 x 600 hall units.
export function paintFloor(c: Brush) {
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
  for (let x = 127; x < 804; x += 114) {
    label(c, "› ›", x, 298, 32, "#ffb182");
  }
  box(c, stage.x, 0, stage.w, stage.h + 5, 15, "#c66b4d");
  box(c, stage.x, 0, stage.w, stage.h, 15, "#932440", ink);
  box(c, 332, -12, 282, 104, 10, "#ae3452", "#ffc571");
  for (let i = 0; i <= 14; i++) flower(c, 350 + 17.5 * i, 10 + 15 * Math.sin(i * Math.PI / 7) ** 2, 6);
  label(c, "✦   WEDDING STAGE   ✦", 473, 61, 19, cream);
  for (const { x, y, w, h } of tables) {
    for (const dx of [25, 71]) {
      for (const dy of [-4, h - 11]) box(c, x + dx, y + dy, 19, 16, 5, "#955242", ink);
    }
    box(c, x, y + 5, w, h, 22, "#cd8955");
    box(c, x, y, w, h, 22, "#fff9df", "#a4593a");
    box(c, x + 44, y + 1, 27, h - 2, 2, "#eb876a");
    for (const dx of [24, 91]) for (const dy of [22, 64]) {
      dot(c, x + dx, y + dy, 12, "#eabcd0");
      dot(c, x + dx, y + dy, 10, "#fff");
      dot(c, x + dx, y + dy, 7, "#f8dfac");
    }
    flower(c, x + 57, y + 43, 10);
  }

  box(c, washroom.x - 5, washroom.y, washroom.w + 5, washroom.h + 5, 18, "#b2dec7", leaf);
  label(c, "Washroom", 81, 511, 21, leaf);
  label(c, "SAFE ZONE", 81, 540, 15, leaf);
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
  label(c, "PANEER →", 887, 214, 21, cream);
  label(c, "ENTRANCE", 65, 223, 17, ink);
}

function person(c: Brush, x: number, y: number, title: string, color: string, met = false, player = false) {
  c.save();
  c.globalAlpha = met ? 0.63 : 1;
  box(c, x - 19, y + 10, 38, 13, 7, "#6e2d2f33");
  dot(c, x, y, 20, player ? "#fff" : ink);
  dot(c, x, y, 17.5, color);
  dot(c, x, y - 5, 12, "#402232");
  dot(c, x, y - 2, 10, "#ffbf8c");
  dot(c, x - 4, y - 3, 1.6, ink);
  dot(c, x + 4, y - 3, 1.6, ink);
  c.beginPath();
  c.arc(x, y, 4, 0.25, Math.PI - 0.25);
  c.lineWidth = 1.5;
  c.strokeStyle = ink;
  c.stroke();
  const caption = met ? title + " ✓" : title;
  c.font = "bold 17px Arial";
  const w = c.measureText(caption).width + 18;
  const cx = Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, x));
  const cy = y < 53 || (player && y < height - 53) ? y + 38 : y - 38;
  box(c, cx - w / 2, cy - 13, w, 26, 9, player ? gold : color, player ? ink : cream);
  label(c, caption, cx, cy + 1, 17, player ? ink : "#fff");
  c.restore();
}

export function draw(c: Brush, floor: HTMLCanvasElement, h: Hall, game: Game) {
  c.drawImage(floor, 0, 0);
  if (h.cooldown > 0) {
    box(c, 7, 524, 150, 32, 6, ink);
    label(c, "KNOCK!  " + Math.ceil(h.cooldown) + "s", 82, 540, 16, cream);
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
      c.fillStyle = protectedNow ? "#c2743820" : "#ee53254d";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = protectedNow ? "#c2743855" : "#cd441f";
      c.stroke();
    }
  }
  const goal = h.path.at(-1);
  if (goal) {
    dot(c, goal.x, goal.y, 10, leaf);
    dot(c, goal.x, goal.y, 6, cream);
  }
  for (const g of h.guests) {
    const r = relatives[g.who];
    person(c, g.x, g.y, r.name, r.color, game.met.includes(g.who));
    if (h.pursuing === g || h.search?.guest === g) {
      dot(c, g.x + 19, g.y - 18, 11, gold);
      label(c, "!", g.x + 19, g.y - 17, 18, ink);
    }
  }
  person(c, 807, game.passedBua ? 435 : 300, "Bua ji", relatives.bua.color, game.passedBua);
  person(c, 917, 309, "Dadi", relatives.dadi.color);
  if (protectedNow) dot(c, h.player.x, h.player.y, 26, "#159c9677");
  person(c, h.player.x, h.player.y, "You", "#057a74", false, true);
}
