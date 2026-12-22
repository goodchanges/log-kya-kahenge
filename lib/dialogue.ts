import { statement } from "./statement.ts";
import { personalize, scripts, type Tactic } from "./relatives.ts";
import type { ReplyRequest } from "./reply.ts";

const relation = /\b(sharma|verma|pinky|chacha|aunty|auntie|uncle|didi|bua|dadi|rohan)\b/i;

// Repair common Hindi spillover locally. Never reject a valid tactic for style.
function readable(line: string) {
  const familiar = line.match(/\b(beta|arre|accha|achha|shaadi)\b/gi) ?? [];
  const hindi = /\b(hai|hain|hoon|tha|thi|kya|kiya|mera|meri|mere|aapka|aapki|aapke|tumhare|tumhari|tumhara|tera|teri|tere|ka|ki|ko|ke|se|ne|toh|nahi|nahin|mein|tum|aap|abhi|aaya|gaya|kar|raha|rahi|samajh|khatam|sab|log|batao|kaise|bolo|lagta|bahut|bhi|aur|wala|wali|matlab|liya|hua|karo|waah|sunna|suna|bataiye|kaisa|kaisi|lagti|ab|hum|yeh|sach|kab|kahan|mujhe|kyun|badiya|chahiye|bataana|rahe|pata|karna|haan|bata|kuch|keh|chalo)\b/i;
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
    if (name && !/^(?:I|IT|PM|AM|OK|TV|LOL|OMG|YES|NO|NOT|DJ|AI)$/i.test(name) && !relation.test(name) && name !== input.name) return name;
  }
}

// Use concrete details supplied by the player when a model wanders off topic.
// Only interpolate bounded names, dates, grades and wedding vocabulary.
function detailFor(input: ReplyRequest, tactic: Tactic) {
  const { text, topic, name } = input;
  const month = text.match(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/)?.[0];
  if (topic === "marriage" && month && tactic === "lie") {
    return { key: month, story: name + " booked every wedding hall in " + month + "!" };
  }
  if (topic === "masters" && tactic === "lie") {
    const place = text.match(/\b(?:in|to|at) ([A-Z][a-z]{2,20})\b/)?.[1];
    if (place && place !== month && !relation.test(place)) {
      return { key: place, story: name + " is giving the keynote in " + place + "!" };
    }
  }
  const grade = topic === "marks" && text.match(/\b(?:10|\d\.\d{1,2})\b/)?.[0];
  if (grade && tactic === "lie") return { key: grade, story: name + " got " + grade + " and the dean wants a selfie!" };
  const dish = text.match(/\b(?:buffet|paneer|gulab jamuns?|chutneys?|samosas?|desserts?|cake|biryani|chaat|jalebis?|ice cream|sweets?|laddoos?)\b/i)?.[0];
  if (dish && tactic === "joke") {
    const food = dish.toLowerCase() === "buffet" ? "the buffet" : dish.toLowerCase();
    const story = topic === "masters" ? name + " is defending a thesis on " + food + "!" :
      topic === "marriage" ? name + " exchanged vows with " + food + "!" :
      topic === "marks" ? name + " got full marks for finding " + food + "!" :
      name + " is now head of quality control for " + food + "!";
    return { key: dish, story, food: true };
  }
}

function stage(line: string) {
  if (/\b(rename|renamed|renaming)\b/i.test(line)) return 3;
  if (/\b(bought|owns?|buy|buying|owner)\b/i.test(line)) return 2;
  if (/\b(runs?|running|heads?|leads?|CEO|boss)\b/i.test(line)) return 1;
  return 0;
}

function companyStory(input: ReplyRequest, company: string, story: string, tactic: Tactic) {
  const { name, heard, rumours } = input;
  const prior = heard ? rumours.filter(r => r.includes(company)) : [];
  const steps = [
    name + " has an offer from " + company + "!",
    name + " is running " + company + " before payday!",
    name + " just bought " + company + "!",
    company + " is being renamed after " + name + "!",
    name + " just gave " + company + " as a wedding gift!",
  ];
  const current = Math.max(prior.length - 1, ...prior.map(stage));
  const level = stage(story);
  const repeats = prior.includes(story) || (current >= 0 && level <= current);
  const unrelated = !story.includes(company) || /\bthen\b.*\bthen\b/i.test(story);
  if (tactic === "honest") {
    return unrelated || repeats ? company + " has been sworn to secrecy about " + name + "." : story;
  }
  return unrelated || repeats ? steps[Math.min(current + 1, steps.length - 1)] : story;
}

function buildRumour(input: ReplyRequest, tactic: Tactic, story: string, fallback: string, company?: string) {
  const { name, topic, text } = input;
  const { privacy, factual } = statement(topic, text);
  if (privacy) return company ? name + " made " + company + " sign a vow of silence!" :
    name + " made the whole family sign a secrecy agreement!";
  if (company && factual && (tactic === "honest" || /\b(?:lied|made up|invented|wasn't true)\b/i.test(text))) {
    return "Family sources withdraw the " + company + " story in record time!";
  }
  // Drop invented jobs, first-person boasts and gender guesses.
  if (/^(?:I|I'm|He|She|My)\b/i.test(story)) story = "";
  if (company) return companyStory(input, company, story, tactic);
  const detail = detailFor(input, tactic);
  const jobStory = /\b(hired|recruited|employed|startup|company|job offer|joined|CEO)\b/i;
  if (jobStory.test(story) && (topic !== "job" || !jobStory.test(text))) story = "";
  if (detail && (!story || (!detail.food && !story.toLowerCase().includes(detail.key.toLowerCase())))) return detail.story;
  return story || fallback;
}

// Quote the actual post so even a repaired opener points back to the group.
function askAbout(rumour: string) {
  const neutral = rumour.replace(new RegExp(relation, "gi"), "someone");
  const quote = "“" + neutral + "” ";
  const questions: [RegExp, string][] = [
    [/\b(secrecy|silence)\b/i, "Am I allowed to know that?"],
    [/\bwithdraw\b/i, "Should I delete my congratulations?"],
    [/\b(bought|owns)\b/i, "Did you put it on the wedding gift list?"],
    [/\b(runs?|running|CEO|boss)\b/i, "Can I slip you a CV with dessert?"],
    [/\boffer from\b/i, "How did everyone get the news before me?"],
    [/\bwedding hall/i, "Which one am I supposed to turn up at?"],
    [/\bvows\b/i, "Was the ceremony before or after lunch?"],
    [/\bthesis\b/i, "Will there be samples at the defence?"],
    [/\b(keynote|speech)\b/i, "Have you written the speech yet?"],
    [/\b(full marks|dean)\b/i, "Can you tutor my neighbour’s kid?"],
    [/\badvice\b/i, "How much time have you got?"],
  ];
  const question = questions.find(([pattern]) => pattern.test(neutral))?.[1] ?? "Is that how you remember it?";
  if (quote.length + question.length <= 160) return quote + question;
  return "I heard “" + complete(neutral, 120, "The whole family is talking.") + "” Is that true?";
}

function sharesDetail(opener: string, rumour: string, name: string) {
  const words = rumour.toLowerCase().match(/\b[a-z0-9]{3,}\b/g) ?? [];
  const common = new Set([name.toLowerCase(), "the", "that", "and", "with", "has", "was", "now", "just", "for", "are", "they", "you", "from", "this"]);
  const question: string[] = opener.toLowerCase().match(/\b[a-z0-9]+\b/g) ?? [];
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
  if (!readable(text) && statement(input.topic, input.text).privacy) {
    reply = continues ? "Fair enough. Shall we talk about the food?" : "Fair enough. My lips are sealed.";
  }
  if (continues && !reply.endsWith("?")) {
    const follow = script.followUp.endsWith("?") ? script.followUp : script.opening;
    const joined = complete(reply, 179 - follow.length, stock) + " " + follow;
    reply = readable(joined) ? joined : stock + " " + follow;
  }

  const stockStory = written?.rumour ?? "That answer left everyone speechless!";
  const fallback = personalize(stockStory.split(/(?<=[.!?])\s/)[0], input.name);
  const first = story.match(/^.+?[.!?](?=\s|$)/s)?.[0] ?? story;
  const candidate = complete(first, 79, "");
  const company = employer(input);
  const rumour = buildRumour(input, tactic, candidate, fallback, company);
  const usable = rumour === candidate && readable(question) && question.length <= 160 &&
    question.endsWith("?") && !relation.test(question) && sharesDetail(question, rumour, input.name) &&
    (!company || (question.includes(company) && stage(question) === stage(rumour)));
  const nextOpener = usable ? question : askAbout(rumour);
  return { reply, rumour, nextOpener };
}
