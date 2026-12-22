import { expect, it } from "vitest";
import { advance, inside, newHall, route, sees, tables, walkable, washroom } from "../lib/hall";
import { order, scripts } from "../lib/relatives";
import { newGame, reduceGame, settings, type Game } from "../lib/rules";

const none = { x: 0, y: 0 };
const alone = () => ({ ...newGame(), met: [...order] });

it("guarantees an opening conversation even if trying to run straight to dinner", () => {
  const h = newHall();
  let game = newGame();
  for (let i = 0; i < 60; i++) game = advance(h, game, { x: 1, y: 0 }, 1 / 15);
  expect(game.active?.who).toBe("sharma");
  expect(h.elapsed).toBeLessThan(5);
  expect(h.player.x).toBe(64);
});

it("blocks lines of sight at tables, the stage, the washroom and beyond the cone", () => {
  const g = newGame();
  const npc = { ...newHall().guests[0], x: 173, y: 173, facing: 0 };
  expect(sees(npc, { x: 308, y: 173 }, g)).toBe(false);
  expect(sees({ ...npc, x: 310, y: 60 }, { x: 410, y: 60 }, g)).toBe(false);
  expect(sees({ ...npc, x: 70, y: 510 }, { x: 120, y: 510 }, g)).toBe(false);
  expect(sees(npc, { x: 110, y: 173 }, g)).toBe(false);
  expect(sees({ ...npc, y: 290 }, { x: 320, y: 290 }, g)).toBe(false);
  expect(sees({ ...npc, y: 290 }, { x: 320, y: 290 }, { ...g, calls: 0 })).toBe(true);
});

it("routes taps around tables and onto the nearest floor when tapping a solid", () => {
  const h = newHall();
  h.player = { x: 80, y: 160 };
  const to = { x: 678, y: 530 };
  h.path = route(h.player, to);
  expect(h.path.length).toBeGreaterThan(1);
  const g = alone();
  for (let i = 0; i < 360; i++) {
    advance(h, g, none, 1 / 60);
    expect(walkable(h.player)).toBe(true);
  }
  expect(h.player).toEqual(to);
  for (const table of tables) expect(walkable(route(h.player, table).at(-1)!)).toBe(true);
});

it("slides along an obstacle and moves consistently at different frame rates", () => {
  const h = newHall();
  h.player = { x: 170, y: 140 };
  advance(h, alone(), { x: 1, y: 1 }, 0.2);
  expect(h.player.x).toBe(170);
  expect(h.player.y).toBeCloseTo(140 + settings.playerSpeed * 0.2 / Math.sqrt(2));
  const move = (fps: number) => {
    const hall = newHall();
    for (let i = 0; i < fps; i++) advance(hall, alone(), { x: 1, y: 0 }, 1 / fps);
    return hall.player.x;
  };
  expect(move(30)).toBeCloseTo(move(120));
});

it("keeps the clock ticking while hidden in the washroom", () => {
  const h = newHall();
  h.player = { x: 100, y: 535 };
  const g = advance(h, { ...newGame(), met: ["sharma"] }, none, 3);
  expect(inside(h.player, washroom)).toBe(true);
  expect(g.minute).toBe(settings.startMinute + 1);
});

it("ends the pursuit, retires the cone and protects the next three seconds", () => {
  const h = newHall();
  h.player = { x: 375, y: 226 };
  let g = advance(h, { ...newGame(), met: ["sharma"] }, none, 0.1);
  expect(h.pursuing?.who).toBe("verma");
  for (let i = 0; i < 10; i++) g = advance(h, g, none, 0.1);
  expect(g.active?.who).toBe("verma");
  g = reduceGame(g, { type: "phone" });
  h.player = { x: h.guests[2].x, y: h.guests[2].y };
  for (let i = 0; i < 29; i++) g = advance(h, g, none, 0.1);
  expect(h.pursuing).toBeNull();
  expect(g.active).toBeNull();
  expect(g.met).toContain("verma");
});

it.each([246, 300, 354])("guards the food at y=%i even during grace", y => {
  const h = newHall();
  h.player = { x: 740, y };
  h.path = route(h.player, { x: 900, y });
  const g = advance(h, { ...alone(), minute: settings.openMinute, grace: 3 }, none, 0.25);
  expect(g.active?.who).toBe("bua");
  expect(g.ending).toBeNull();
});

function afterSharma(tactic: "honest" | "lie" | "phone"): Game {
  const talking = reduceGame(newGame(), { type: "start", who: "sharma" });
  if (tactic === "phone") return reduceGame(talking, { type: "phone" });
  return reduceGame(talking, { type: "reply", reply: scripts.job.options.find(r => r.tactic === tactic)! });
}

it.each(["lie", "phone"] as const)("starts one search after grace following a %s, then catches the player", tactic => {
  const h = newHall();
  let game = advance(h, afterSharma(tactic), none, 2.99);
  expect(h.search).toBeNull();
  game = advance(h, game, none, 0.02);
  expect(h.search?.guest.who).toBe("verma");
  expect(h.pursuing).toBeNull();
  expect(settings.searchSpeed).toBeLessThan(settings.playerSpeed);
  game = advance(h, game, none, 6);
  expect(game.active?.who).toBe("verma");
  expect(game.active?.heard).toBe(game.rumours[0].rumour);
  expect(h.search).toBeNull();
});

it("chooses the nearest remaining guest at grace expiry, not the first in the roster", () => {
  const h = newHall();
  const g = advance(h, afterSharma("lie"), none, 2.9);
  h.player = { x: 737, y: 395 };
  advance(h, g, none, 0.2);
  expect(h.search?.guest.who).toBe("chacha");
});

it("keeps walking controls live during a search, and hiding cancels it for good", () => {
  const h = newHall();
  let g = advance(h, afterSharma("lie"), none, 3.1);
  const initial = h.player.y;
  g = advance(h, g, { x: 0, y: 1 }, 0.5);
  expect(h.player.y).toBeGreaterThan(initial);
  expect(h.search).not.toBeNull();
  h.path = route(h.player, { x: 80, y: 530 });
  g = advance(h, g, none, 1.5);
  expect(h.search).toBeNull();
  expect(inside(h.player, washroom)).toBe(true);
  g = advance(h, g, { x: 0, y: -1 }, 1);
  expect(h.search).toBeNull();
  expect(g.active).toBeNull();
});

it("does not schedule a search after an honest reply or when hiding at grace expiry", () => {
  const h = newHall();
  const g = advance(h, afterSharma("honest"), none, 9);
  expect(g.active).toBeNull();
  expect(h.search).toBeNull();
  const hidden = newHall();
  hidden.player = { x: 75, y: 525 };
  const safe = advance(hidden, afterSharma("lie"), none, 4);
  advance(hidden, safe, { x: 0, y: -1 }, 1);
  expect(hidden.search).toBeNull();
});

it("abandons a search after 12 seconds without restarting it", () => {
  const h = newHall();
  const g = { ...afterSharma("lie"), met: ["sharma", "pinky", "chacha"] } satisfies Game;
  let state: Game = advance(h, g, none, 3);
  // Keep the player out of reach so this checks the deadline independently of routes.
  for (let i = 0; i < 119; i++) {
    h.player.x = h.guests[1].x > 380 ? 70 : 700;
    state = advance(h, state, none, 0.1);
  }
  expect(h.search?.remaining).toBeCloseTo(0.1, 1);
  state = advance(h, state, none, 0.12);
  expect(h.search).toBeNull();
  expect(state.active).toBeNull();
  advance(h, state, none, 0.5);
  expect(h.search).toBeNull();
});

it("knocks after a continuous visit, cancels movement, and blocks re-entry for 10 seconds", () => {
  const h = newHall();
  h.player = { x: 82, y: 500 };
  let g = advance(h, alone(), none, 10);
  g = advance(h, g, { x: 0, y: -1 }, 0.4);
  expect(h.visit).toBe(0);
  h.player = { x: 82, y: 500 };
  g = advance(h, g, none, 14.99);
  expect(inside(h.player, washroom)).toBe(true);
  g = advance(h, g, none, 0.01);
  expect(inside(h.player, washroom)).toBe(false);
  expect(walkable(h.player)).toBe(true);
  expect(h.cooldown).toBeCloseTo(10);
  h.path = route(h.player, { x: 70, y: 540 });
  g = advance(h, g, none, 1);
  expect(h.path).toHaveLength(0);
  g = advance(h, g, { x: 0, y: 1 }, 8.9);
  expect(inside(h.player, washroom)).toBe(false);
  advance(h, g, { x: 0, y: 1 }, 0.4);
  expect(inside(h.player, washroom)).toBe(true);
});

it("warns once on a held key, lets the player leave and opens at 9:15", () => {
  const h = newHall();
  h.player.x = 749;
  let g = advance(h, alone(), { x: 1, y: 0 }, 0.12);
  const warning = g.feedback;
  expect(warning?.who).toBe("bua");
  expect(h.player.x).toBeLessThan(749);
  g = advance(h, g, { x: 1, y: 0 }, 3);
  expect(g.feedback).toBe(warning);
  expect(g.active).toBeNull();
  expect(g.rumours).toHaveLength(0);
  expect(h.player.x).toBeLessThan(755);
  g = advance(h, g, { x: -1, y: 0 }, 1);
  expect(h.turnedAway).toBe(false);
  h.path = route(h.player, { x: 900, y: 300 });
  g = advance(h, { ...g, minute: settings.openMinute - 0.2 }, none, 2);
  expect(g.active?.who).toBe("bua");
});

it.each([225, 375])("leaves a walkable exit near the table at y=%i", y => {
  const h = newHall();
  h.player = { x: 754, y };
  const g = advance(h, alone(), { x: 1, y: 0 }, 0.01);
  expect(g.feedback?.who).toBe("bua");
  expect(walkable(h.player)).toBe(true);
  const ready = advance(h, { ...g, minute: settings.openMinute - 0.1 }, none, 0.31);
  expect(ready.feedback).toBeNull();
});
