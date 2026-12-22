import { describe, expect, it } from "vitest";
import { clock, newGame, reduceGame as step, settings, sightMultiplier, type Game } from "../lib/rules";
import { order, personalize, phone, scripts, topics, type Regular, type Tactic } from "../lib/relatives";
import { asReply, requestFor, validateAnswer } from "../lib/reply";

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
  function fixed(game: Game, text: string, claim: string | null, nextOpener: string, contradicts: string | null = null) {
    const input = requestFor(game, text);
    const answer = validateAnswer({
      tactic: claim ? "lie" : "nonsense", claim, contradicts, mood: "suspicious",
      reply: claim ? "Quite the promotion!" : "Where do you work?",
      rumour: "Sam is making news at Deloitte!", nextOpener,
    }, input)!;
    return step(game, { type: "reply", reply: asReply(input, answer) });
  }

  it("replays the three Deloitte lies without a contradiction and reaches Bua ji on 20", () => {
    const typo = fixed(start(newGame("Sam"), "sharma"), "delotie", null, "Where do you work?");
    expect(typo.battery).toBe(95);
    const first = fixed(typo, "deloitte company", "Works at Deloitte", "Senior manager at Deloitte?");
    expect(first.feedback).toMatchObject({
      effect: "Lie. 1 open lie: −25 at Bua ji.", firstLieFact: "Still job hunting after 3 rejections",
    });
    const secondTalk = start(wait(first), "pinky");
    expect(secondTalk.active?.question).toContain("Senior manager at Deloitte?");
    const second = fixed(secondTalk, "yes", "Senior manager at Deloitte", "Director at Deloitte?");
    expect(second.feedback?.effect).toBe("Lie. 2 open lies: −50 at Bua ji.");
    expect(second.feedback?.firstLieFact).toBeUndefined();
    const thirdTalk = start(wait(second), "verma");
    expect(thirdTalk.active?.question).toContain("Director at Deloitte?");
    const third = fixed(thirdTalk, "yes", "Director at Deloitte", "When did you get promoted?");
    expect(third.replies.map(r => r.cost)).toEqual([5, 0, 0, 0]);
    expect(third.feedback?.effect).toBe("Lie. 3 open lies: −75 at Bua ji.");
    const final = bua(wait(atOpening(third), 4 * settings.secondsPerMinute));
    expect(clock(final.minute)).toBe("9:19 PM");
    expect(final).toMatchObject({ battery: 20, ending: null, active: { who: "bua", question: "When did you get promoted?" } });
  });

  it("charges a conflicting employer immediately and still shows both open lies", () => {
    const first = fixed(start(newGame(), "sharma"), "Deloitte", "Only works at Deloitte", "What role?");
    const next = fixed(start(wait(first), "pinky"), "I work only at TCS", "Only works at TCS", "Which team?", "c1");
    expect(next.battery).toBe(85);
    expect(next.feedback?.effect).toBe("Lie. 2 open lies: −50 at Bua ji. Contradiction: −15 now.");
  });

  it("shows the truth reminder only once even after clearing a lie", () => {
    const first = say(start(newGame(), "verma"), "lie");
    expect(first.feedback?.firstLieFact).toBe("7.1 CGPA");
    const clear = say(start(wait(first), "sharma"), "honest");
    expect(clear.lies).toHaveLength(0);
    const again = say(start(wait(clear), "pinky"), "lie");
    expect(again.feedback?.effect).toBe("Lie. 1 open lie: −25 at Bua ji.");
    expect(again.feedback?.firstLieFact).toBeUndefined();
  });

  it("wins by mixing jokes with honest replies", () => {
    const g = order.reduce((game, who) => say(say(start(wait(game), who), "joke"), "honest"), newGame());
    expect(eat(say(bua(atOpening(g)), "joke"))).toMatchObject({ battery: 35, ending: "food" });
  });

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
    expect(g.rumours[0].rumour).toBe(personalize(phone.rumour, g.name));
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
    const lie = say(talk, "lie", true);
    expect(lie.feedback?.effect).toBe("Lie: battery −25 · Bua ji");
    const again = say(say(lie, "nonsense"), "rude");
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
    const first = typed(start(newGame("Sam"), "sharma"), "Infosys called, I start next Monday!", "lie");
    return start(wait(first), "verma");
  }

  function typed(game: Game, line: string, tactic: Tactic, admitsTruth?: boolean, contradicts?: string) {
    return step(game, { type: "reply", reply: {
      line, tactic, claim: tactic === "lie" ? line : null, admitsTruth, contradicts, response: "I see.", mood: "pleased",
      rumour: "Sam made the news.", nextOpening: "What news?",
    } });
  }

  it("closes the topic after a refusal but keeps a linked lie for Bua ji", () => {
    const g = afterClaim();
    const refused = typed(g, "Can we talk about this another day?", "honest", false, "c1");
    expect(refused).toMatchObject({ battery: 90, closed: ["job"], lies: g.lies, active: null });
    expect(refused.feedback?.effect).not.toContain("Coming clean");
    expect(bua(atOpening(refused))).toMatchObject({ battery: 65, readOut: g.lies });
  });

  it("ignores a missing flag even when the line mentions job hunting and links an open lie", () => {
    const g = afterClaim();
    expect(typed(g, "I'm still job hunting.", "honest", undefined, "c1")).toMatchObject({
      battery: 90, lies: g.lies, closed: ["job"],
    });
  });

  it("never lets a joke clear the Infosys lie, even with a bad flag and a link", () => {
    const g = afterClaim();
    const result = typed(g, "My real job is testing every sofa in this hall.", "joke", true, "c1");
    expect(result).toMatchObject({ battery: 95, lies: g.lies, closed: [], active: { turns: 1 } });
  });

  it.each([undefined, "c1"])("clears the Infosys lie once when the AI confirms the admission, link %s", link => {
    const g = afterClaim();
    expect(g.lies[0].claim).toContain("Infosys");
    const correction = typed(g, "Okay fine, there is no Infosys. Nobody has hired me yet.", "honest", true, link);
    expect(correction).toMatchObject({ battery: 85, closed: ["job"], lies: [] });
    expect(correction.feedback?.effect).toContain("Coming clean");
  });

  it("clears all lies on the admitted topic and only the linked one elsewhere", () => {
    const g = afterClaim();
    const other = { id: "c3", topic: "marks" as const, claim: "9.9 CGPA" };
    const keep = { ...other, id: "c4" };
    const state = { ...g, lies: [...g.lies, { ...g.lies[0], id: "c2" }, other, keep] };
    expect(typed(state, "I lied.", "honest", false, "c3").lies).toEqual(state.lies);
    expect(typed(state, "I lied.", "honest", true, "unknown").lies).toEqual([other, keep]);
    expect(typed(state, "I lied.", "honest", true, "c3")).toMatchObject({ battery: 85, lies: [keep] });
    expect(say(state, "honest")).toMatchObject({ battery: 85, lies: [other, keep] });
  });
});
