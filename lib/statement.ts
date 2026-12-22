import type { Subject } from "./relatives.ts";

const truths: Partial<Record<Subject, RegExp>> = {
  job: /\b(?:unemployed|jobless|out of work|job[- ](?:hunting|searching)|(?:looking|searching) for (?:a )?(?:job|work)|still applying|(?:three|3) rejections|(?:don't|do not) have a job|(?:still )?no job|haven't (?:found|landed|got) a job|(?:job|naukri) (?:nahi|nahin|dhundh|dhoondh))\b/i,
  marks: /\b7\.1(?:0+)?\b|\bseven point one\b/i,
  marriage: /\b(?:(?:i'm |i am |still |^|main )single(?=$|[.,!]| (?:and|aur|hoon|by|right|for|today)\b)|not looking (?:for (?:a )?(?:match|partner)|to (?:date|marry))|not dating|not engaged|shaadi nahi)\b/i,
  masters: /\b(?:undecided|unsure|not sure|still deciding|haven't (?:decided|made up my mind)|haven't chosen|no decision|decide nahi|pata nahi)\b/i,
};

// A privacy request is not a retraction, even if the model linked a claim.
export function statement(topic: Subject, text: string) {
  const line = text.toLowerCase().replaceAll("’", "'").trim();
  const privacy = /\b(?:rather not|prefer not|private|no comment|don't want to (?:talk|discuss)|not comfortable|let's not|nahi batana|leave .{0,40} out of|change the subject|keep .{0,30} to myself|skip (?:that|this)|pass on (?:that|this))\b/.test(line);
  const factual = !!truths[topic]?.test(line);
  return { privacy, factual };
}
