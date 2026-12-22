import { describe, expect, it } from "vitest";
import { newGame, reduceGame, settings, type Game } from "../lib/rules";
import { scripts, type Regular, type Tactic } from "../lib/relatives";
import { gossipText, rank, results } from "../lib/results";
import { portrait } from "../lib/portraits";

function meet(game: Game, who: Regular) {
  return reduceGame(reduceGame(game, { type: "time", seconds: 3 }), { type: "start", who });
}
function say(game: Game, tactic: Tactic) {
  const option = scripts[game.active!.topic].options.find(r => r.tactic === tactic)!;
  return reduceGame(game, { type: "reply", reply: { ...option, rumour: "Same message." } });
}

describe("wedding card and group chat", () => {
  it.each([[100, "Family Legend"], [70, "Family Legend"], [69, "Smooth Operator"], [40, "Smooth Operator"],
    [39, "Barely Made It"], [1, "Barely Made It"], [0, ""]] as const)("ranks %i battery", (battery, title) => {
    expect(rank(battery)).toBe(title);
  });

  it("tracks the actual source through a follow-up, even with duplicate text, and resets after honesty", () => {
    const first = say(meet(newGame(), "sharma"), "lie");
    const second = say(say(meet(first, "pinky"), "joke"), "deflect");
    const third = say(meet(second, "verma"), "honest");
    const fourth = say(meet(third, "chacha"), "lie");
    expect(fourth.rumours.map(p => p.parent)).toEqual([undefined, 0, 1, undefined]);
    expect(fourth.rumours[0].rumour).toBe(fourth.rumours[1].rumour);
    expect(fourth.lies).toHaveLength(1);
    expect(results(fourth).lies).toBe(2);
    const text = gossipText({ ...fourth, ending: "clock" });
    for (const post of fourth.rumours) {
      for (const line of post.said) expect(text).toContain(line);
      expect(text).toContain(post.rumour);
    }
    expect(text).toContain("Lies told 2");
    expect(text).not.toContain("undefined");
  });

  it("counts only the lies Bua ji actually read in her penalty tip", () => {
    const g = say(meet(newGame(), "sharma"), "lie");
    const loss = reduceGame({ ...g, minute: settings.openMinute, battery: settings.buaPenalty }, { type: "bua" });
    expect(results(loss)).toMatchObject({ title: "", lies: 1, tip: expect.stringContaining("1 open lie") });
    expect(results({ ...g, ending: "clock" }).tip).toContain("9:15");
  });

  it("provides eighteen distinct SVG cameos", () => {
    const portraits = (["sharma", "verma", "pinky", "chacha", "bua", "dadi"] as const)
      .flatMap(who => (["pleased", "suspicious", "shocked"] as const).map(mood => portrait(who, mood)));
    expect(new Set(portraits).size).toBe(18);
    for (const src of portraits) expect(src.startsWith("data:image/svg+xml")).toBe(true);
  });
});
