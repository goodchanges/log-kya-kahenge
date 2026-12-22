import { expect, it } from "vitest";
import { advance, inside, newHall, route, sees, tables, walkable, washroom } from "../lib/hall";
import { order } from "../lib/relatives";
import { newGame, reduceGame, settings } from "../lib/rules";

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
  const g = advance(h, { ...alone(), grace: 3 }, none, 0.25);
  expect(g.active?.who).toBe("bua");
  expect(g.ending).toBeNull();
});
