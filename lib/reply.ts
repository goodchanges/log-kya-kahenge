import { order, topics, type Reply, type Speaker, type Subject, type Tactic } from "./relatives.ts";
import { readableLines } from "./dialogue.ts";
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
  heard?: boolean;
}

export interface Dialogue {
  reply: string;
  tactic: Tactic;
  admitsTruth: boolean;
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
  // Only bound the copy sent as context. The screen and recap keep the original text.
  let reaction: string | undefined;
  for (const r of game.replies.filter(r => r.who === talk.who)) {
    conversation.push({ speaker: "relative", text: shorten(reaction ?? r.question, 300) });
    conversation.push({ speaker: "player", text: r.line });
    // A repeated question on screen is a reminder, not another line spoken by the relative.
    reaction = r.mood ? r.response : undefined;
  }
  conversation.push({ speaker: "relative", text: shorten(reaction ?? talk.question, 300) });
  return {
    relative: talk.who, topic: talk.topic, turn: talk.turns ? 2 : 1,
    name: game.name, text: text.trim(), conversation,
    claims: game.replies.flatMap(r => r.claim ? [{ id: r.id, topic: r.topic, claim: r.claim }] : []).slice(-8),
    heard: !!talk.heard,
    rumours: game.rumours.slice(-4).map(post => shorten(post.rumour, 120)),
  };
}

export function asReply(input: ReplyRequest, answer: Dialogue): Reply {
  return {
    tactic: answer.tactic, line: input.text, claim: answer.claim, response: answer.reply,
    contradiction: answer.tactic === "lie" && answer.contradicts !== null,
    contradicts: answer.contradicts, admitsTruth: answer.admitsTruth, mood: answer.mood,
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
  const fields = "relative topic turn name text conversation claims rumours";
  if (!shape(input, fields) && !shape(input, fields + " heard")) return false;
  if (input.heard !== undefined && typeof input.heard !== "boolean") return false;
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

function shorten(text: string, limit: number) {
  const value = text.trim();
  if (value.length <= limit) return value;
  const head = value.slice(0, limit);
  const sentences = head.match(/^.*[.!?](?=\s|$)/s);
  if (sentences) return sentences[0];
  const lastWord = head.lastIndexOf(" ");
  return (lastWord > 0 ? head.slice(0, lastWord) : head.slice(0, limit - 1)) + "…";
}

const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";

export function validateAnswer(raw: unknown, input: ReplyRequest,
                               invalid?: (field: keyof Dialogue) => void): Dialogue | null {
  const data = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const tactic = tactics.find(t => t === data.tactic);
  if (!tactic) { invalid?.("tactic"); return null; }
  const lines = readableLines(input.name, clean(data.reply), clean(data.rumour), clean(data.nextOpener));
  if (!lines.reply) { invalid?.("reply"); return null; }

  const summary = clean(data.claim);
  const claim = tactic === "lie" && (!summary || summary === input.text)
    ? input.text : shorten(summary, 120) || null;
  return {
    ...lines, tactic, claim, admitsTruth: tactic === "honest" && data.admitsTruth === true,
    mood: data.mood === "pleased" || data.mood === "shocked" ? data.mood : "suspicious",
    contradicts: input.claims.find(c => c.id === data.contradicts)?.id ?? null,
  };
}
