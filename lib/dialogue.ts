import { personalize, scripts, type Tactic } from "./relatives.ts";
import type { ReplyRequest } from "./reply.ts";

const relation = /\b(sharma|verma|pinky|chacha|aunty|auntie|uncle|didi|bua|dadi|rohan)\b/i;

// Repair common Hindi spillover locally. Never reject a valid tactic for style.
function readable(line: string) {
  const familiar = line.match(/\b(beta|arre|accha|achha|shaadi)\b/gi) ?? [];
  const hindi = /\b(hai|hain|hoon|tha|thi|kya|kiya|mera|meri|ka|ki|ko|ke|se|ne|toh|nahi|nahin|mein|tum|aap|abhi|aaya|gaya|kar|raha|rahi|samajh|khatam|sab|log|batao|kaise|bolo|lagta|bahut|bhi|aur|wala|wali|matlab|liya|hua|karo|waah|sunna|suna|bata|kuch|keh|chalo)\b/i;
  return !!line && familiar.length <= 2 && !/[\u0900-\u097f]/.test(line) && !hindi.test(line);
}

// Prefer a whole thought. If the first sentence cannot fit, use a written line.
function complete(text: string, limit: number, fallback: string) {
  if (!readable(text)) return fallback;
  if (text.length <= limit && !/(?:[,;:…-]|\.\.\.)$/.test(text)) {
    return /[.!?]["”']?$/.test(text) ? text : text.length < limit ? text + "." : fallback;
  }
  const first = text.match(/^.+?[.!?](?=\s|$)/s)?.[0];
  return first && first.length <= limit && !first.endsWith("...") ? first : fallback;
}

// Prefer a concrete company in the player's own words over one invented in chat.
function employer(input: ReplyRequest) {
  if (input.topic !== "job") return;
  const sources = [input.text];
  if (input.heard) {
    sources.push(...input.claims.filter(c => c.topic === "job").map(c => c.claim).reverse());
    sources.push(input.rumours.at(-1) ?? "");
  }
  for (const source of sources) {
    const name = source.match(/\b(?:at|for|joined|joining|from|runs|bought|with) ([A-Z][a-zA-Z0-9&]{1,22})\b/)?.[1]
      ?? source.match(/\b([A-Z][a-zA-Z0-9&]{1,22}) (?:mein|se)\b/)?.[1]
      ?? source.match(/\b(?!CEO\b|CTO\b|CFO\b|HR\b|CGPA\b|MBA\b)[A-Z]{2,12}\b/)?.[0];
    if (name && !relation.test(name) && name !== input.name) return name;
  }
}

function sharesDetail(opener: string, rumour: string, name: string) {
  const words = rumour.toLowerCase().match(/\b[a-z0-9]{3,}\b/g) ?? [];
  const common = new Set([name.toLowerCase(), "the", "that", "and", "with", "has", "was", "now", "just", "for", "are", "they", "you", "from", "this"]);
  const question = opener.toLowerCase();
  return words.some(word => !common.has(word) && question.includes(word));
}

export function readableLines(input: ReplyRequest, tactic: Tactic, text: string, story: string, question: string) {
  const script = scripts[input.topic];
  const written = script.options.find(o => o.tactic === tactic);
  const continues = input.relative === "bua" ? ["lie", "rude", "nonsense"].includes(tactic)
    : input.turn === 1 && ["deflect", "joke", "nonsense"].includes(tactic);
  const stock = personalize(written?.response ?? (tactic === "rude"
    ? "That was uncalled for. Even the band went quiet!" : "Did the wedding DJ scramble your words?"), input.name);
  let reply = complete(text, 180, stock);
  if (continues && !reply.endsWith("?")) {
    const follow = script.followUp;
    reply = complete(reply, 179 - follow.length, stock) + " " + follow;
  }

  const fallback = personalize(written?.rumour ?? "That answer left everyone speechless!", input.name);
  const company = employer(input);
  const old = input.heard ? input.rumours.at(-1) : undefined;
  const firstSentence = story.match(/^.+?[.!?](?=\s|$)/s)?.[0] ?? story;
  let rumour = complete(firstSentence, 120, fallback);
  if (company && (!rumour.includes(company) || rumour === old)) {
    const count = input.heard ? input.rumours.filter(r => r.includes(company)).length : 0;
    const name = input.name;
    const steps = [
      name + " has an offer from " + company + "!",
      name + " is running " + company + " before the first payday!",
      name + " just bought " + company + "!",
      company + " is being renamed after " + name + "!",
    ];
    rumour = tactic === "honest" ? company + " has been sworn to secrecy about " + name + "." :
      steps[Math.min(count, steps.length - 1)];
  }

  const usable = readable(question) && question.length <= 160 && question.endsWith("?") &&
    !relation.test(question) && (company ? question.includes(company) : sharesDetail(question, rumour, input.name));
  const neutral = rumour.replace(new RegExp(relation, "gi"), "someone");
  const nextOpener = usable ? question : "I heard “" + complete(neutral, 130, fallback) + "” Is that true?";
  return { reply, rumour, nextOpener };
}
