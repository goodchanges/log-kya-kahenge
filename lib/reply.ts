import { order, personalize, scripts, topics, type Reply, type Speaker, type Subject, type Tactic } from "./relatives.ts";
import type { Game } from "./rules";

export interface ReplyRequest {
  relative: Speaker;
  topic: Subject;
  turn: 1 | 2;
  name: string;
  text: string;
  conversation: { speaker: "player" | "relative"; text: string }[];
  claims: { id: string; topic: Subject; claim: string }[];
  rumours: string[];
}

export interface Dialogue {
  reply: string;
  tactic: Tactic;
  claim: string | null;
  contradicts: string | null;
  rumour: string;
  nextOpener: string;
  mood: "pleased" | "suspicious" | "shocked";
}
export type Result = { mode: "ai"; model: string; answer: Dialogue } | { mode: "scripted" };

export function requestFor(game: Game, text: string): ReplyRequest {
  const talk = game.active!;
  const conversation: ReplyRequest["conversation"] = [];
  for (const r of game.replies.filter(r => r.who === talk.who)) {
    conversation.push({ speaker: "relative", text: personalize(r.question, game.name) });
    conversation.push({ speaker: "player", text: r.line });
  }
  conversation.push({ speaker: "relative", text: personalize(talk.question, game.name) });
  return {
    relative: talk.who, topic: talk.topic, turn: talk.turns ? 2 : 1,
    name: game.name, text: text.trim(), conversation,
    claims: game.replies.flatMap(r => r.claim ? [{ id: r.id, topic: r.topic, claim: r.claim }] : []).slice(-8),
    rumours: game.rumours.slice(-4).map(post => personalize(post.rumour, game.name)),
  };
}

export function asReply(input: ReplyRequest, answer: Dialogue): Reply {
  return {
    tactic: answer.tactic, line: input.text, claim: answer.claim, response: answer.reply,
    contradiction: answer.tactic === "lie" && answer.contradicts !== null,
    contradicts: answer.contradicts, mood: answer.mood,
    rumour: answer.rumour, nextOpening: answer.nextOpener,
  };
}

function shape(value: unknown, fields: string): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = fields.split(" ");
  return Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

function line(value: unknown, max: number): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= max;
}

const subject = (value: unknown) => [...topics, "family"].some(t => t === value);
const claimId = (value: unknown): value is string => line(value, 32) && /^[a-zA-Z0-9_-]+$/.test(value);

export function validRequest(input: unknown): input is ReplyRequest {
  if (!shape(input, "relative topic turn name text conversation claims rumours")) return false;
  const { relative, topic, turn, name, text, conversation, claims, rumours } = input;
  return [...order, "bua"].some(r => r === relative) && subject(topic) &&
    (topic !== "family" || relative === "bua") && (turn === 1 || turn === 2) &&
    line(name, 20) && line(text, 200) &&
    Array.isArray(conversation) && conversation.length <= 41 &&
    conversation.every(m => shape(m, "speaker text") &&
      (m.speaker === "relative" || m.speaker === "player") && line(m.text, 300)) &&
    Array.isArray(claims) && claims.length <= 8 &&
    claims.every(c => shape(c, "id topic claim") && claimId(c.id) && subject(c.topic) && line(c.claim, 200)) &&
    new Set(claims.map(c => c.id)).size === claims.length &&
    Array.isArray(rumours) && rumours.length <= 4 && rumours.every(r => line(r, 120));
}

const tactics: Tactic[] = ["honest", "lie", "deflect", "joke", "rude", "nonsense"];
const relation = /\b(sharma|verma|pinky|chacha|aunty|auntie|uncle|didi|bua|dadi|rohan)\b/i;

function shorten(text: string, limit: number) {
  const value = text.trim();
  if (value.length <= limit) return value;
  const head = value.slice(0, limit);
  const sentences = head.match(/^.*[.!?](?=\s|$)/s);
  if (sentences) return sentences[0];
  const lastWord = head.lastIndexOf(" ");
  return lastWord > 0 ? head.slice(0, lastWord) : head.slice(0, limit - 1) + "…";
}

const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";

export function validateAnswer(raw: unknown, input: ReplyRequest,
                               invalid?: (field: keyof Dialogue) => void): Dialogue | null {
  const data = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const tactic = tactics.find(t => t === data.tactic);
  if (!tactic) { invalid?.("tactic"); return null; }
  const text = clean(data.reply);
  if (!text) { invalid?.("reply"); return null; }

  const continues = input.relative === "bua" ? ["lie", "rude", "nonsense"].includes(tactic)
    : input.turn === 1 && ["deflect", "joke", "nonsense"].includes(tactic);
  let reply = shorten(text, 180);
  if (continues && !reply.endsWith("?")) {
    const follow = scripts[input.topic].followUp;
    reply = shorten(text, 179 - follow.length) + " " + follow;
  }

  const summary = clean(data.claim);
  const claim = tactic === "lie" && (!summary || summary === input.text)
    ? input.text : shorten(summary, 120) || null;
  const fallback = tactic === "rude" || tactic === "nonsense"
    ? "That answer left everyone speechless!" : claim || input.text;
  const rumour = shorten(clean(data.rumour) || fallback, 120);
  const opener = clean(data.nextOpener);
  const neutral = rumour.replace(new RegExp(relation, "gi"), "someone");
  const nextOpener = !opener || opener.length > 160 || relation.test(opener)
    ? "I heard “" + neutral.slice(0, 130) + "” Is that true?" : opener;
  return {
    reply, tactic, claim, rumour, nextOpener,
    mood: data.mood === "pleased" || data.mood === "shocked" ? data.mood : "suspicious",
    contradicts: input.claims.find(c => c.id === data.contradicts)?.id ?? null,
  };
}
