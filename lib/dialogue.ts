const relative = /\b(?:sharma|verma|pinky|chacha|aunty|auntie|uncle|didi|bua|dadi|rohan)\b/i;

function sentence(text: string, max: number, punctuation = ".") {
  if (!text || /\p{Script=Devanagari}/u.test(text)) return "";
  const line = /[.!?…]["'”’)]*$/.test(text) ? text : text + punctuation;
  if (line.length <= max) return line;
  // If even the first sentence is too long, keep it intact instead of losing the answer.
  let end = 0;
  for (const stop of line.matchAll(/[.!?…]["'”’)]*(?=\s|$)/g)) {
    const next = stop.index + stop[0].length;
    if (end && next > max) break;
    end = next;
  }
  return line.slice(0, end);
}

const singular = new Map(Object.entries({
  am: "is", are: "is", were: "was", have: "has", do: "does", "don't": "doesn't",
  "aren't": "isn't", "haven't": "hasn't", "weren't": "wasn't",
  need: "needs", feed: "feeds", say: "says", want: "wants", make: "makes",
  work: "works", run: "runs", own: "owns", start: "starts", get: "gets", go: "goes",
  "'m": " is", "'re": " is", "'ve": " has", "'ll": " will", "'d": "’d",
}));

function nameSubject(text: string, name: string) {
  if (text === name || text.startsWith(name + " ")) return text;
  if (/^Your\s/i.test(text)) return name + "'s" + text.slice(4);
  if (/^(?:He|She)(?=\s|['’](?:s|ll|d)\b)/i.test(text)) return text.replace(/^\w+/, () => name);
  const match = /^(?:They|I)\b(\s*)(['’a-z]+)\b/i.exec(text);
  if (!match || /\b(?:me|my|our|myself|their|themselves)\b/i.test(text)) return text;
  const [prefix, space, verb] = match;
  const word = verb.toLowerCase().replace("’", "'");
  const same = /^(?:will|would|can|could|may|might|should|must|had|got|was|did|won|bought|made|became|[a-z]+ed)$/;
  if (singular.has(word) && /\b(?:and|or|but)\s+(?:also\s+)?[a-z]+\b/i.test(text)) return text;
  const replacement = singular.get(word) ?? (same.test(word) ? verb : null);
  return replacement ? name + space + replacement + text.slice(prefix.length) : text;
}

export function readableLines(name: string, reply: string, rumour: string, opener: string) {
  const story = nameSubject(rumour, name);
  const question = sentence(opener, 160, "?");
  return {
    reply: sentence(reply, 180),
    rumour: sentence(story, 120) || name + " said something, and now everyone is discussing it.",
    nextOpener: question && !relative.test(question) ? question : "What is this I'm hearing about you, " + name + "?",
  };
}
