import { describe, expect, it } from "vitest";
import { clock, newGame, reduceGame as step, settings, sightMultiplier, type Game } from "../lib/rules";
import { order, phone, scripts, topics, type Regular, type Tactic } from "../lib/relatives";

const wait = (game: Game, seconds = 3) => step(game, { type: "time", seconds });
const start = (game: Game, who: Regular) => step(game, { type: "start", who });
const atOpening = (game: Game) => wait(game, (settings.openMinute - game.minute) * settings.secondsPerMinute);
const bua = (game: Game) => step(game, { type: "bua" });
const eat = (game: Game) => step(game, { type: "food" });
const call = (game: Game) => step(game, { type: "phone" });

function say(game: Game, tactic: Tactic, contradiction = false): Game {
  if (!game.active) throw new Error("No conversation");
  const choices = scripts[game.active.topic].options;
  const chosen = choices.find(r => r.tactic === tactic) ?? choices[0];
  return step(game, { type: "reply", reply: { ...chosen, tactic, contradiction } });
}

function four(tactic: Tactic) {
  return atOpening(order.reduce((game, who) => say(start(wait(game), who), tactic), newGame()));
}

describe("wedding routes", () => {
  it("charges for every open lie even when the claim travels unchanged", () => {
    const g = four("lie");
    expect(g.lies).toHaveLength(4);
    expect(new Set(g.rumours.map(post => post.rumour)).size).toBe(4);
    expect(g.rumours[0].rumour).toContain("got the job");
    expect(g.rumours[1].rumour).toContain("buying a flat");
    expect(g.rumours[3]).not.toHaveProperty("to");
    expect(g.battery).toBe(100);
    expect(bua(g)).toMatchObject({ readOut: g.lies, battery: 0, active: null, ending: "battery" });
  });

  it("asks Bua ji’s exact final question even when all topics are closed and wins on 30", () => {
    const g = four("honest");
    expect(g.closed).toEqual(topics);
    expect(bua(g).active?.question).toBe("So what should I tell the family about you?");
    const passed = say(bua(g), "honest");
    expect(passed.minute).toBe(g.minute);
    expect(wait(passed, 999)).toBe(passed);
    expect(eat(passed)).toMatchObject({ ending: "food", battery: 30 });
    expect(eat(g)).toBe(g);
  });

  it("wins on 50 by alternating honesty with joke then deflect", () => {
    const g = order.reduce((game, who, i) => {
      const talk = start(wait(game), who);
      return i % 2 ? say(say(talk, "joke"), "deflect") : say(talk, "honest");
    }, newGame());
    const result = eat(say(bua(atOpening(g)), "honest"));
    expect(result).toMatchObject({ battery: 50, ending: "food" });
    expect(result.replies).toHaveLength(7);
    expect(result.rumours).toHaveLength(5);
    expect(result.rumours[1].said).toEqual(result.replies.slice(1, 3).map(r => r.line));
  });

  it("resets the whole state including the name, phone, lies and rumours", () => {
    const g = say(start(wait(call(start(newGame("Sam"), "sharma"))), "verma"), "lie");
    expect(step(eat(say(bua(atOpening(g)), "deflect")), { type: "reset" })).toEqual(newGame("Beta"));
  });
});

describe("questions and costs", () => {
  it("freezes mid-conversation and loses on the 10 minute charge", () => {
    const g = start(wait(newGame(), 240), "sharma");
    expect(clock(g.minute)).toBe("9:50 PM");
    const talking = say(wait(g, 500), "joke");
    expect(talking.ending).toBeNull();
    expect(talking.minute).toBe(g.minute);
    expect(talking.active?.question).toBe(scripts.job.followUp);
    expect(say(talking, "deflect")).toMatchObject({ minute: settings.closeMinute, ending: "clock" });
    expect(wait(newGame(), 270).ending).toBe("clock");
  });

  it("passes an open rumour to Bua ji after the fourth guest and reads out the claim first", () => {
    const g = order.reduce((state, who, i) => say(start(wait(state), who), i === 3 ? "lie" : "honest"), newGame());
    const question = bua(atOpening(g));
    expect(question.readOut).toEqual([{ id: "c4", topic: "masters", claim: g.replies[3].claim }]);
    expect(question.battery).toBe(35);
    expect(question.active?.question).toBe(g.rumours[3].nextOpening);
    expect(say(question, "honest")).toMatchObject({ battery: 20, passedBua: true, lies: [] });
  });

  it("charges repeats across conversations, once per reply", () => {
    const g = say(say(start(newGame(), "sharma"), "joke"), "joke");
    expect(g.battery).toBe(80);
    expect(say(start(wait(g), "verma"), "joke").battery).toBe(65);
    expect(start(g, "verma")).toBe(g);
    const safe = wait(g);
    expect(start(safe, "sharma")).toBe(safe);
  });

  it("charges 15 for a contradiction and clears only the current topic when coming clean", () => {
    const g = say(start(newGame(), "sharma"), "lie");
    const more = say(start(wait(g), "verma"), "lie", true);
    expect(more.battery).toBe(85);
    const otherLie = { id: "other", topic: "marks" as const, claim: "Top of the class" };
    const clean = say(start(wait({ ...more, lies: [...more.lies, otherLie] }), "pinky"), "honest");
    expect(clean).toMatchObject({ battery: 70, closed: ["job"], lies: [otherLie] });
    expect(clean.replies.at(-1)?.reason).toBe("Coming clean");
    expect(g.lies).toHaveLength(1);
  });

  it.each(["pinky", "verma", "chacha"] as const)("passes Sharma Aunty’s story directly to %s", who => {
    const g = wait(say(start(newGame(), "sharma"), "lie"));
    const talk = start(g, who);
    expect(talk.active?.heard).toBe(g.rumours[0].rumour);
    expect(talk.active?.question).toContain(g.rumours[0].nextOpening);
    expect(talk.active?.topic).toBe("job");
    const next = wait(say(talk, "lie"));
    const third = start(next, who === "verma" ? "pinky" : "verma");
    expect(third.active?.heard).toBe(next.rumours[1].rumour);
    expect(third.active?.question).toContain(next.rumours[1].nextOpening);
  });

  it("sends the player back for free until 9:15, preserving the latest rumour for Bua ji", () => {
    expect(clock(newGame().minute)).toBe("8:30 PM");
    const g = wait(say(start(newGame(), "sharma"), "lie"), 104);
    expect(clock(g.minute)).toBe("9:14 PM");
    const early = bua(g);
    expect(early).toEqual({ ...g, feedback: { who: "bua", effect: "Bua ji", text: expect.stringContaining("ready") } });
    expect(eat(early)).toBe(early);
    const ready = bua(wait(early, 1));
    expect(clock(ready.minute)).toBe("9:15 PM");
    expect(ready.active?.question).toBe(g.rumours[0].nextOpening);
    expect(ready.readOut).toEqual(g.lies);
    expect(ready.battery).toBe(75);
  });

  it("falls back from closed gossip and a closed own topic", () => {
    const g = say(start(newGame(), "pinky"), "lie");
    expect(g.rumours[0]).not.toHaveProperty("to");
    const received = start(wait(g), "sharma");
    expect(received.active?.topic).toBe("marriage");
    expect(received.active?.question).toContain(g.rumours[0].nextOpening);
    const closed = wait(say(received, "honest"));
    expect(start(closed, "verma").active?.topic).toBe("marks");
    expect(start({ ...closed, closed: ["marriage", "marks"] }, "verma").active?.topic).toBe("job");
  });

  it("only ordinary relatives leave for free with every topic closed", () => {
    const g = { ...newGame(), closed: [...topics] };
    for (const who of order) {
      expect(start(g, who)).toMatchObject({ minute: g.minute, battery: 100, active: null, met: [who], rumours: [] });
    }
    const lies = [{ id: "other", topic: "marks" as const, claim: "9.8" }];
    expect(bua(atOpening({ ...g, lies }))).toMatchObject({ battery: 75, readOut: lies, active: { topic: "family" } });
  });

  it("keeps a previous tactic after the one phone call, posts only the call, and expands sight", () => {
    const g = call(say(start(newGame(), "sharma"), "deflect"));
    expect(g).toMatchObject({ battery: 95, calls: 0, closed: [], minute: 1240, active: null });
    expect(g.rumours).toHaveLength(1);
    expect(g.rumours[0].said).toHaveLength(2);
    expect(g.rumours[0].rumour).toBe(phone.rumour);
    expect(sightMultiplier(g)).toBe(1.25);
    const next = start(wait(g), "verma");
    expect(call(next)).toBe(next);
    expect(say(next, "deflect").battery).toBe(80);
  });

  it("handles rude and nonsense and ends a regular encounter by turn two", () => {
    const talk = start(newGame(), "sharma");
    expect(say(talk, "rude")).toMatchObject({ battery: 80, active: null });
    expect(say(say(talk, "nonsense"), "nonsense")).toMatchObject({ battery: 90, active: null });
  });

  it("Bua ji ignores phone calls and retries past two turns, with one cost per reply", () => {
    const talk = bua(atOpening(newGame()));
    expect(call(talk)).toBe(talk);
    const again = say(say(say(talk, "lie", true), "nonsense"), "rude");
    expect(again.active?.turns).toBe(3);
    expect(again.battery).toBe(50);
    expect(say(again, "honest")).toMatchObject({ battery: 35, lies: [], passedBua: true });
  });

  it("keeps lethal costs final, even when Bua would otherwise accept a reply", () => {
    const g = say(bua({ ...atOpening(newGame()), battery: 5 }), "deflect");
    expect(g).toMatchObject({ ending: "battery", passedBua: false });
    expect(eat(g)).toBe(g);
  });
});

describe("admission is separate from honesty", () => {
  function afterClaim() {
    const claim = say(start(newGame(), "sharma"), "lie");
    return start(wait(claim), "verma");
  }

  function typed(game: Game, line: string, contradicts: string | null = null, tactic: Tactic = "honest") {
    return step(game, { type: "reply", reply: {
      line, tactic, claim: null, contradicts, response: "I see.", mood: "pleased",
      rumour: "Someone heard news.", nextOpening: "What news?",
    } });
  }

  it.each(["I'd rather not discuss that.", "Can we leave my work situation out of dinner, please?"])(
    "keeps a lie after a boundary even with a spurious contradiction, then charges at Bua ji: %s", line => {
      const g = afterClaim();
      const refused = typed(g, line);
      expect(refused).toMatchObject({ battery: 90, closed: ["job"], lies: g.lies, active: null });
      expect(refused.feedback?.effect).not.toContain("Coming clean");
      expect(bua(atOpening(refused))).toMatchObject({ battery: 65, readOut: g.lies });
    });

  it("does not erase a job lie for a playful dodge, even if it was misclassified or mentions a true grade", () => {
    const g = afterClaim();
    const dessert = "Uncle my biggest project right now is finishing this plate of gulab jamun";
    expect(typed(g, dessert)).toMatchObject({ battery: 90, lies: g.lies });
    expect(typed(g, dessert, "c1", "joke")).toMatchObject({ battery: 95, lies: g.lies, closed: [] });
    expect(typed(g, "I got 7.1.")).toMatchObject({ battery: 90, lies: g.lies });
  });

  it.each(["I'm still looking for a job.", "Meri job nahi lagi.", "I am unemployed."])(
    "charges once for a factual admission without a contradiction id: %s", line => {
      const g = typed(afterClaim(), line);
      expect(g).toMatchObject({ battery: 85, closed: ["job"], lies: [] });
      expect(g.replies.at(-1)?.reason).toBe("Coming clean");
    });

  it.each([
    ["verma", "My actual CGPA is 7.1."],
    ["pinky", "I'm single and not looking."],
    ["chacha", "I'm still deciding about a master's."],
  ] as const)("checks a typed truth about the topic raised by %s", (who, line) => {
    const g = start(wait(say(start(newGame(), who), "lie")), "sharma");
    expect(typed(g, line)).toMatchObject({ battery: 85, lies: [] });
    expect(typed(g, "I'm unemployed.").lies).toEqual(g.lies);
  });

  it("charges only once for both a correction and a matching truth", () => {
    const correction = typed(afterClaim(), "I made up the offer. I'm still job hunting after three rejections.", "c1");
    expect(correction).toMatchObject({ battery: 85, closed: ["job"], lies: [] });
    expect(correction.feedback?.effect).toContain("Coming clean");
  });

  it("only clears a specifically contradicted open claim when no truth is stated", () => {
    const g = afterClaim();
    const same = { ...g, lies: [...g.lies, { ...g.lies[0], id: "c2" }] };
    const line = "That offer story was made up.";
    expect(typed(same, line, "c1")).toMatchObject({ battery: 85, lies: [same.lies[1]] });
    expect(typed(same, line, "unknown")).toMatchObject({ battery: 90, lies: same.lies });
    expect(typed(same, "I don't have a job.")).toMatchObject({ battery: 85, lies: [] });
  });
});
