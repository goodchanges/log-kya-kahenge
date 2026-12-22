import {
  bua, friendly, phone, relatives, retell, scripts, topics,
  type Gossip, type Regular, type Reply, type Speaker, type Subject,
} from "./relatives";

export const settings = {
  battery: 100,
  startMinute: 20 * 60 + 30,
  openMinute: 21 * 60 + 15,
  closeMinute: 22 * 60,
  secondsPerMinute: 3,
  conversationMinutes: 10,
  replyLimit: 2,
  calls: 1,
  cost: { joke: 5, deflect: 5, honest: 10, lie: 0, rude: 20, nonsense: 5 },
  repeat: 15,
  comeClean: 15,
  contradiction: 15,
  buaPenalty: 25,
  expandedSight: 1.25,
  graceSeconds: 3,
  searchSeconds: 12,
  searchSpeed: 86,
  washroomSeconds: 15,
  washroomCooldown: 10,
  greetingSeconds: 2.3,
  closingSeconds: 3,
  playerSpeed: 130,
  patrolSpeed: 37,
  approachSpeed: 115,
  sight: 142,
  halfAngle: Math.PI / 5,
} as const;

export interface Lie { id: string; topic: Subject; claim: string }
interface Exchange extends Reply {
  id: string;
  question: string;
  who: Speaker;
  topic: Subject;
  cost: number;
  reason: string;
}
interface Rumour extends Gossip {
  who: Speaker;
  topic: Subject;
  drawsCompany: boolean;
  said: string[];
}
interface Conversation {
  who: Speaker;
  topic: Subject;
  question: string;
  turns: number;
  heard?: string;
}

export interface Game {
  name: string;
  battery: number;
  minute: number;
  calls: number;
  grace: number;
  met: Regular[];
  closed: Subject[];
  lies: Lie[];
  readOut: Lie[];
  replies: Exchange[];
  rumours: Rumour[];
  active: Conversation | null;
  passedBua: boolean;
  ending: "clock" | "battery" | "food" | null;
  feedback: { who: Speaker; effect: string; text: string } | null;
}

export type GameEvent =
  | { type: "time"; seconds: number }
  | { type: "start"; who: Regular }
  | { type: "reply"; reply: Reply }
  | { type: "phone" }
  | { type: "bua" }
  | { type: "food" }
  | { type: "reset"; name?: string };

export function newGame(name = ""): Game {
  return {
    name: name.trim().slice(0, 20) || "Beta", battery: settings.battery, minute: settings.startMinute,
    calls: settings.calls, grace: 0, met: [], closed: [], lies: [], readOut: [],
    replies: [], rumours: [], active: null, passedBua: false, ending: null, feedback: null,
  };
}

export function clock(minute: number) {
  return (Math.floor(minute / 60) % 12 || 12) + ":" +
    String(Math.floor(minute) % 60).padStart(2, "0") + " PM";
}

export function sightMultiplier(game: Game) {
  return game.calls < settings.calls ? settings.expandedSight : 1;
}

function latestOpenRumour(game: Game) {
  const post = game.rumours.at(-1);
  return post && !game.closed.includes(post.topic) ? post : undefined;
}

function startRegular(game: Game, who: Regular): Game {
  if (game.met.includes(who) || game.grace > 0) return game;
  const met = [...game.met, who];
  const own = relatives[who].topic;
  const open = topics.filter(t => !game.closed.includes(t));
  const heard = latestOpenRumour(game);
  const topic = heard?.topic ?? (open.includes(own) ? own : open[0]);
  if (!topic) {
    return { ...game, met, grace: settings.graceSeconds, feedback: { who, text: friendly, effect: "No cost" } };
  }
  const question = relatives[who].intro + " " + (heard?.nextOpening ?? scripts[topic].opening);
  return { ...game, met, feedback: null, active: { who, topic, turns: 0, question, heard: heard?.rumour } };
}

function startBua(game: Game): Game {
  if (game.minute < settings.openMinute) {
    return { ...game, feedback: { who: "bua", effect: "Bua ji", text: bua.early } };
  }
  const battery = Math.max(0, game.battery - game.lies.length * settings.buaPenalty);
  const heard = latestOpenRumour(game);
  const topic = heard?.topic ?? topics.find(t => !game.closed.includes(t)) ?? "family";
  return {
    ...game, battery, readOut: [...game.lies], feedback: null,
    ending: battery ? null : "battery",
    active: battery ? { who: "bua", topic, turns: 0, question: heard?.nextOpening ?? scripts[topic].opening, heard: heard?.rumour } : null,
  };
}

// A tactic describes how the player replied. It is not evidence of an admission.
// Check the player's words, never the model's paraphrase or the relative's rumour.
const truths: Partial<Record<Subject, RegExp>> = {
  job: /\b(?:unemployed|jobless|job[- ](?:hunting|searching)|(?:looking|searching) for (?:a )?(?:job|work)|still applying|(?:three|3) rejections|(?:don't|do not) have a job|(?:still )?no job|haven't (?:found|landed|got) a job|job (?:nahi|nahin|dhundh|dhoondh)|naukri nahi)\b/i,
  marks: /\b7\.1(?:0+)?\b|\bseven point one\b/i,
  marriage: /\b(?:(?:i'm |i am |still |^|main )single(?=$|[.,! ](?:and|aur|hoon|by|right|for|today|,|\s|$))|not looking (?:for (?:a )?(?:match|partner)|to (?:date|marry))|not dating|not engaged|shaadi nahi)\b/i,
  masters: /\b(?:undecided|unsure|not sure|still deciding|haven't (?:decided|made up my mind)|haven't chosen|no decision|decide nahi|pata nahi)\b/i,
};

function admissions(game: Game, topic: Subject, reply: Reply): Lie[] {
  if (reply.tactic !== "honest") return [];
  const line = reply.line.toLowerCase().replaceAll("’", "'");
  const refusal = /\b(?:rather not|prefer not|private|no comment|don't want to (?:talk|discuss)|not comfortable|let's not|nahi batana|leave .{0,40} out of|change the subject|keep .{0,30} to myself)\b/.test(line);
  const statedTruth = reply.writtenAdmission || (!refusal && truths[topic]?.test(line));
  if (!statedTruth && refusal) return [];
  return game.lies.filter(lie => (statedTruth && lie.topic === topic) || lie.id === reply.contradicts);
}

function price(game: Game, reply: Reply, comingClean: boolean): [number, string] {
  const { tactic } = reply;
  if (game.active?.who === "bua" && tactic === "lie") return [settings.buaPenalty, "Bua ji"];
  if (comingClean)
    return [settings.comeClean, "Coming clean"];
  if (tactic === "lie" && reply.contradiction) return [settings.contradiction, "Contradiction"];
  if (["joke", "deflect", "honest"].includes(tactic) && tactic === game.replies.at(-1)?.tactic)
    return [settings.repeat, "Repeat"];
  return [settings.cost[tactic], ""];
}

function finish(game: Game, convo: Conversation, gossip: Gossip, called = false): Game {
  const { who, topic } = convo;
  const isBua = who === "bua";
  const said = game.replies.filter(r => r.who === who).map(r => r.line);
  if (called) said.push(phone.line);
  const drawsCompany = !isBua && (called || game.replies.at(-1)?.tactic !== "honest");
  const post: Rumour = { who, topic, said, drawsCompany, rumour: gossip.rumour, nextOpening: gossip.nextOpening };
  const minute = Math.min(settings.closeMinute,
    game.minute + (isBua ? 0 : settings.conversationMinutes));
  return {
    ...game, active: null, minute, grace: settings.graceSeconds,
    passedBua: isBua && game.battery > 0,
    rumours: [...game.rumours, post],
    ending: !game.battery ? "battery" : minute >= settings.closeMinute ? "clock" : null,
  };
}

function answer(game: Game, convo: Conversation, reply: Reply): Game {
  const { who, topic, turns } = convo;
  const { tactic, claim } = reply;
  const id = "c" + (game.replies.length + 1);
  const cleared = admissions(game, topic, reply);
  const [cost, reason] = price(game, reply, cleared.length > 0);
  const battery = Math.max(0, game.battery - cost);
  const printed = tactic[0].toUpperCase() + tactic.slice(1);
  const lies = tactic === "lie" ? [...game.lies, { id, topic, claim: claim ?? reply.line }] :
    game.lies.filter(lie => !cleared.includes(lie));
  const note = reason || (tactic === "honest" && topic !== "family" ? "Topic closed" : "");
  const effect = printed + (cost ? ": battery −" + cost : ": free for now") +
    (note ? " · " + note : "") +
    (tactic === "lie" ? ". " + lies.length + " open " + (lies.length === 1 ? "lie." : "lies.") : "");
  const isBua = who === "bua";
  const accepted = ["honest", "joke", "deflect"].includes(tactic);
  const done = !battery || (isBua ? accepted :
    turns + 1 >= settings.replyLimit || ["lie", "honest", "rude"].includes(tactic));
  const generated = reply.mood !== undefined;
  const text = generated ? (done ? reply.response : "") :
    isBua ? (accepted ? bua.aside : bua.retry) : reply.response;
  const updated: Game = {
    ...game, battery,
    replies: [...game.replies, {
      ...reply, id, question: convo.question, cost, reason, topic, who,
    }],
    closed: tactic === "honest" && topic !== "family" ? [...game.closed, topic] : game.closed,
    lies,
    feedback: { who, effect, text },
  };
  if (done) {
    const count = game.replies.filter(r => r.topic === topic && r.claim === claim && r.tactic === "lie").length;
    const gossip = !generated && tactic === "lie" ? retell(topic, count, reply) : reply;
    return finish(updated, convo, gossip);
  }
  const question = generated ? reply.response : isBua ? convo.question : scripts[topic].followUp;
  return { ...updated, active: { ...convo, question, turns: turns + 1 } };
}

export function reduceGame(game: Game, event: GameEvent): Game {
  if (event.type === "reset") return newGame(event.name);
  if (game.ending) return game;
  if (event.type === "food") return game.passedBua ? { ...game, ending: "food" } : game;
  if (game.passedBua) return game;
  if (game.active) {
    if (event.type === "reply") return answer(game, game.active, event.reply);
    if (event.type === "phone" && game.calls && game.active.who !== "bua") {
      return finish({
        ...game, calls: game.calls - 1,
        feedback: { who: game.active.who, effect: "Fake call · sight +" + Math.round((settings.expandedSight - 1) * 100) + "%", text: phone.response },
      }, game.active, phone, true);
    }
    return game; // All walking time is paused, including any fraction of a minute.
  }
  switch (event.type) {
    case "time": {
      if (!Number.isFinite(event.seconds) || event.seconds <= 0) return game;
      const total = game.minute + event.seconds / settings.secondsPerMinute;
      // Keep exact minute boundaries stable across fractional animation frames.
      const minute = Math.min(settings.closeMinute,
        Math.abs(total - Math.round(total)) < 1e-8 ? Math.round(total) : total);
      return {
        ...game, minute, grace: game.grace - event.seconds < 1e-8 ? 0 : game.grace - event.seconds,
        feedback: minute >= settings.openMinute && game.feedback?.text === bua.early ? null : game.feedback,
        ending: minute >= settings.closeMinute ? "clock" : null,
      };
    }
    case "start": return startRegular(game, event.who);
    case "bua": return startBua(game);
    default: return game;
  }
}
