import { order, type Regular } from "./relatives";
import { reduceGame, settings, sightMultiplier, type Game } from "./rules";

export type Point = { x: number; y: number };
export type Rect = Point & { w: number; h: number };
export const width = 960, height = 600;
export const washroom = { x: 0, y: 475, w: 164, h: 125 };
export const stage = { x: 320, y: 0, w: 306, h: 104 };
export const tables: Rect[] = [188, 575].flatMap(x => [132, 380].map(y => ({ x, y, w: 115, h: 86 })));
export const walls = [{ x: 809, y: 0, w: 151, h: 225 }, { x: 809, y: 375, w: 151, h: 225 }];
const solids = [...tables, stage, ...walls];
const radius = 17;
const padded = solids.map(r => ({ x: r.x - radius, y: r.y - radius, w: r.w + 2 * radius, h: r.h + 2 * radius }));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const inside = (p: Point, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const onFloor = (p: Point) => p.x >= radius && p.x <= width - radius && p.y >= radius && p.y <= height - radius;
export const walkable = (p: Point) => onFloor(p) && !padded.some(r => inside(p, r));

// First intersection as a fraction along the segment. Both sight and routes
// use the same walls, with extra clearance for moving characters.
function fraction(a: Point, b: Point, rects: Rect[]) {
  let nearest = 1;
  for (const rect of rects) {
    let low = 0, high = 1;
    for (const axis of ["x", "y"] as const) {
      const d = b[axis] - a[axis];
      const start = rect[axis] - a[axis];
      const end = start + (axis === "x" ? rect.w : rect.h);
      if (d === 0) {
        if (start > 0 || end < 0) high = -1;
      } else {
        low = Math.max(low, Math.min(start / d, end / d));
        high = Math.min(high, Math.max(start / d, end / d));
      }
    }
    if (low <= high) nearest = Math.min(nearest, low);
  }
  return nearest;
}

const clear = (a: Point, b: Point) => fraction(a, b, padded) === 1;
export function ray(a: Point, angle: number, length: number) {
  const dx = Math.cos(angle) * length, dy = Math.sin(angle) * length;
  const t = fraction(a, { x: a.x + dx, y: a.y + dy }, [...solids, washroom]);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

const corners = padded.flatMap(r => [r.x - 1, r.x + r.w + 1].flatMap(x =>
  [r.y - 1, r.y + r.h + 1].map(y => ({ x, y })))).filter(walkable);

function nearestFloor(point: Point) {
  const p = { x: clamp(point.x, radius, width - radius), y: clamp(point.y, radius, height - radius) };
  const r = padded.find(r => inside(p, r));
  if (!r) return p;
  return [
    { ...p, x: r.x - 1 }, { ...p, x: r.x + r.w + 1 },
    { ...p, y: r.y - 1 }, { ...p, y: r.y + r.h + 1 },
    ...corners,
  ].filter(walkable).sort((a, b) => distance(a, p) - distance(b, p))[0];
}

// Dijkstra over the small set of visible obstacle corners, only on a new target.
export function route(from: Point, tap: Point): Point[] {
  const target = nearestFloor(tap);
  if (clear(from, target)) return [target];
  const nodes = [from, ...corners, target];
  const pending = new Set(nodes);
  const cost = new Map([[from, 0]]);
  const previous = new Map<Point, Point>();
  while (pending.size) {
    const best = [...pending].sort((a, b) => (cost.get(a) ?? Infinity) - (cost.get(b) ?? Infinity))[0];
    if (!cost.has(best)) return [];
    if (best === target) break;
    pending.delete(best);
    for (const other of pending) {
      const total = cost.get(best)! + distance(best, other);
      if (total >= (cost.get(other) ?? Infinity) || !clear(best, other)) continue;
      previous.set(other, best);
      cost.set(other, total);
    }
  }
  const path = [target];
  while (previous.get(path[0]) !== from) path.unshift(previous.get(path[0])!);
  return path;
}

interface Guest extends Point {
  who: Regular;
  path: Point[];
  facing: number;
  ends: [Point, Point];
  goal: number;
}
function guest(who: Regular, first: Point, last: Point): Guest {
  return { who, ...first, ends: [first, last], facing: Math.atan2(last.y - first.y, last.x - first.x), goal: 1, path: [] };
}

export function newHall() {
  return {
    player: { x: 64, y: 300 }, path: [] as Point[], elapsed: 0,
    pursuing: null as Guest | null,
    guests: [
      guest("sharma", { x: 195, y: 300 }, { x: 100, y: 300 }),
      guest("verma", { x: 375, y: 145 }, { x: 375, y: 360 }),
      guest("pinky", { x: 494, y: 492 }, { x: 494, y: 258 }),
      guest("chacha", { x: 739, y: 160 }, { x: 739, y: 450 }),
    ],
  };
}
export type Hall = ReturnType<typeof newHall>;

export function sees(guest: Guest, player: Point, game: Game) {
  const d = distance(guest, player);
  if (inside(player, washroom) || d > settings.sight * sightMultiplier(game)) return false;
  const angle = Math.atan2(player.y - guest.y, player.x - guest.x);
  return (d < radius * 2 || Math.cos(angle - guest.facing) >= Math.cos(settings.halfAngle))
    && fraction(guest, player, [...solids, washroom]) === 1;
}

function follow(p: Point, path: Point[], amount: number) {
  while (path.length && amount > 0) {
    const next = path[0], d = distance(p, next);
    if (d > amount) {
      p.x += (next.x - p.x) * amount / d;
      p.y += (next.y - p.y) * amount / d;
      return;
    }
    Object.assign(p, path.shift());
    amount -= d;
  }
}

function steer(hall: Hall, direction: Point, dt: number) {
  const p = hall.player;
  const d = Math.hypot(direction.x, direction.y);
  const amount = settings.playerSpeed * dt;
  if (!d) return follow(p, hall.path, amount);
  hall.path = [];
  // Resolve each axis independently so diagonal movement slides along edges.
  for (const axis of ["x", "y"] as const) {
    const next = { ...p, [axis]: p[axis] + direction[axis] * amount / d };
    if (walkable(next)) p[axis] = next[axis];
  }
}

function simulate(hall: Hall, game: Game, direction: Point, dt: number): Game {
  const p = hall.player;
  hall.elapsed += dt;
  const greeting = !game.met.includes(order[0]);
  if (greeting) hall.pursuing = hall.guests[0];
  if (!hall.pursuing) steer(hall, direction, dt);

  if (!game.passedBua && p.x >= 755 && p.y >= 225 && p.y <= 375) {
    hall.path = [];
    return reduceGame(game, { type: "bua" });
  }
  if (game.passedBua && p.x >= 862) return reduceGame(game, { type: "food" });

  for (const g of hall.guests) {
    const met = game.met.includes(g.who);
    if (!game.passedBua && !game.grace && !met && !hall.pursuing && sees(g, p, game)) {
      hall.pursuing = g;
      hall.path = [];
      g.path = [];
    }
    if (hall.pursuing === g) {
      if (!g.path.length) g.path = route(g, p);
      const gap = distance(g, p);
      const speed = greeting ? (distance(g.ends[0], p) - 46) / settings.greetingSeconds : settings.approachSpeed;
      if (gap <= 46 && clear(g, p)) {
        hall.pursuing = null;
        g.path = [];
        return reduceGame(game, { type: "start", who: g.who });
      }
      if (!g.path.length) { hall.pursuing = null; continue; }
      g.facing = Math.atan2(g.path[0].y - g.y, g.path[0].x - g.x);
      follow(g, g.path, speed * dt);
    } else {
      if (!g.path.length) {
        if (distance(g, g.ends[g.goal]) < 1) g.goal = 1 - g.goal;
        g.path = route(g, g.ends[g.goal]);
      }
      const target = g.path[0];
      if (target) g.facing = Math.atan2(target.y - g.y, target.x - g.x);
      follow(g, g.path, dt * settings.patrolSpeed);
    }
  }
  return game;
}

// The animation owns positions. Game rules only receive time and encounters.
export function advance(hall: Hall, before: Game, direction: Point, seconds: number): Game {
  if (before.active || before.ending || seconds <= 0) return before;
  let game = reduceGame(before, { type: "time", seconds });
  if (game.ending) return game;
  let remaining = Math.min(seconds, 0.25);
  while (remaining > 0 && !game.active && !game.ending) {
    const dt = Math.min(remaining, 1 / 60);
    game = simulate(hall, game, direction, dt);
    remaining -= dt;
  }
  return game;
}
