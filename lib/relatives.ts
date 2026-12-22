export const topics = ["job", "marks", "marriage", "masters"] as const;
export type Topic = (typeof topics)[number];
export type Subject = Topic | "family";
export type Tactic = "joke" | "deflect" | "honest" | "lie" | "rude" | "nonsense";

export const truth = {
  job: ["Job", "Still job hunting after 3 rejections"],
  marks: ["Marks", "7.1 CGPA"],
  marriage: ["Marriage", "Single and not looking"],
  masters: ["Master’s", "Unsure about doing a master’s"],
} satisfies Record<Topic, [string, string]>;

export const order = ["sharma", "verma", "pinky", "chacha"] as const;
export type Regular = (typeof order)[number];
export type Speaker = Regular | "bua";

export const relatives = {
  sharma: { name: "Sharma Aunty", topic: "job", color: "#a32145", intro: "Arre, {name}! My Rohan just got promoted." },
  verma: { name: "Verma Uncle", topic: "marks", color: "#245c83", intro: "{name}, one small piece of advice. It has nine parts." },
  pinky: { name: "Pinky Didi", topic: "marriage", color: "#9a3880", intro: "Oho, {name}! I’ve already saved a few profiles." },
  chacha: { name: "Chacha ji", topic: "masters", color: "#086859", intro: "{name}! All roads lead to Canada. Some via Dubai." },
  bua: { name: "Bua ji", color: "#702544" },
  dadi: { name: "Dadi", color: "#355f47" },
} as const;

export interface Gossip {
  rumour: string;
  nextOpening: string;
}

export interface Reply extends Gossip {
  tactic: Tactic;
  line: string;
  claim: string | null;
  mood?: "pleased" | "suspicious" | "shocked";
  contradicts?: string | null;
  response: string;
  contradiction?: boolean;
  writtenAdmission?: boolean;
  admitsTruth?: boolean;
}

function option(tactic: Tactic, line: string, response: string, rumour: string,
                nextOpening: string, claim = line): Reply {
  return { tactic, line, response, rumour, nextOpening, claim, writtenAdmission: tactic === "honest" };
}

export const scripts: Record<Subject, { opening: string; followUp: string; options: Reply[] }> = {
  job: {
    opening: "So, where are you working these days?",
    followUp: "Accha, but what do I tell everyone about your job?",
    options: [
      option("joke", "Full-time at the buffet. Great benefits.", "At least lunch is sorted.",
        "{name} is working in catering!", "When did you start running a catering company?"),
      option("deflect", "How did you land your first job?", "Finally! Someone wants the full story.",
        "{name} asked me for career advice.", "I hear you want me to find you a job?"),
      option("honest", "Three rejections so far. I’m still looking.", "Their loss, {name}. Keep trying.",
        "Three companies are already talking to {name}.", "Which of the three companies will you pick?"),
      option("lie", "I have a final interview in Bangalore.", "Wonderful! I’ll tell just one person.",
        "{name} got the job in Bangalore!", "Heard you’re buying a flat in Bangalore. Two bedrooms?"),
    ],
  },
  marks: {
    opening: "What’s your CGPA this semester?",
    followUp: "Just between us, what was the number?",
    options: [
      option("joke", "It’s like a movie rating. Worth watching.", "Four stars? Out of how many?",
        "{name} is getting excellent reviews.", "Did the dean really give you a standing ovation?"),
      option("deflect", "What did you score back in college?", "Back then the exams were MUCH harder.",
        "{name} wants to compare marks with the elders.", "Why are you starting a family merit list?"),
      option("honest", "It’s 7.1. I’m happy to leave it there.", "Good. Enjoy the wedding.",
        "{name} got a seven. Might be out of seven.", "Full marks again?"),
      option("lie", "9.8 this time. Top of my class.", "I knew it! Let me get a photo.",
        "{name} topped the whole college!", "Is the university naming a library after you?"),
    ],
  },
  marriage: {
    opening: "Anyone special? Should I start looking?",
    followUp: "Come on, do I keep next winter free?",
    options: [
      option("joke", "I’m very committed to the paneer.", "At least it’s a good match.",
        "{name} is in a committed relationship!", "Did you really meet your soulmate at the buffet?"),
      option("deflect", "How did the happy couple meet?", "Oh, I introduced them! Technically.",
        "{name} wants a love story just like this one.", "So you’ve booked the same wedding hall?"),
      option("honest", "I’m single and not looking, thanks.", "Okay, {name}. I’ll put my phone away.",
        "{name} has incredibly high standards.", "Do applicants really need three references?"),
      option("lie", "Actually, I’m already engaged.", "And I found out like THIS?",
        "{name} is getting married this winter!", "Why haven’t I got my invitation yet?"),
    ],
  },
  masters: {
    opening: "Have you decided where to do your master’s?",
    followUp: "So should we start filling out applications?",
    options: [
      option("joke", "I’ve mastered the art of sleeping in.", "A research degree, clearly.",
        "{name} is researching sleep.", "Are you opening a sleep lab in Toronto?"),
      option("deflect", "How cold does Canada get in December?", "Nothing two sweaters and a third sweater can’t fix.",
        "{name} is shopping for winter coats.", "Are you flying to Canada this December?"),
      option("honest", "I’m still deciding if I want a master’s.", "Take your time. Canada will wait.",
        "{name} is weighing several options.", "How many universities are fighting over you?"),
      option("lie", "I got a full scholarship in Toronto.", "I’ll get my suitcase!",
        "Canada is paying {name} to move there!", "Did the Canadian government send a car?"),
    ],
  },
  family: {
    opening: "So what should I tell the family about you?",
    followUp: "Let’s try that again.",
    options: [
      option("joke", "Tell them I survived the questions.", "Just barely. Go on.",
        "{name} survived a family interview.", "Where’s the certificate?"),
      option("deflect", "What would you like them to know about you?", "Now that’s a proper question.",
        "{name} wants my life story.", "When does the biography come out?"),
      option("honest", "Just say I’d like to keep my plans private.", "Fair enough, {name}.",
        "{name} is keeping plans under wraps.", "Such a big secret?"),
      option("lie", "Tell them I’m the CEO of a big company.", "That wasn’t in the group chat. Try again.",
        "{name} runs a company!", "Is the company hiring?"),
    ],
  },
};

// A repeated cover story travels further each time another relative posts it.
const retellings: Record<Topic, [string, string][]> = {
  job: [
    ["{name} is buying a flat in Bangalore!", "Is it true the flat has a room just for guests?"],
    ["{name} has a guest room for the whole family.", "Can we all stay for the housewarming?"],
    ["Housewarming at {name}’s next month. Bring everyone!", "Have you arranged parking for the bus?"],
  ],
  marks: [
    ["They’re naming the library after {name}.", "Are you giving the graduation speech too?"],
    ["{name} is the chief guest at graduation!", "Will the principal introduce you?"],
    ["The principal wants {name} to take over.", "Are you setting next year’s exam paper?"],
  ],
  marriage: [
    ["{name} has already sent out invitations.", "Am I on the guest list?"],
    ["{name} has invited the entire neighbourhood.", "Is the hall big enough for everyone?"],
    ["{name} has booked two wedding halls!", "Which one has the good snacks?"],
  ],
  masters: [
    ["Canada is sending a car to pick up {name}.", "Who’s meeting you at the airport?"],
    ["{name} has an official welcome party in Toronto.", "Is the mayor coming too?"],
    ["The mayor is giving {name} a key to the city!", "Does it also open the university hostel?"],
  ],
};

export function retell(topic: Subject, count: number, original: Gossip): Gossip {
  if (topic === "family" || !count) return original;
  const [rumour, nextOpening] = retellings[topic][Math.min(count, retellings[topic].length) - 1];
  return { rumour, nextOpening };
}

export const phone = {
  line: "Sorry, I have to take this call!",
  response: "Very important, haan? Now everyone’s watching.",
  rumour: "{name} stepped out for a VERY important call.",
  nextOpening: "Who was on that important call? Is there news?",
};
export const friendly = "So good to see you, {name}. Go enjoy the food!";
export const bua = {
  early: "Food isn’t ready yet, {name}. Go meet everyone!",
  intro: "I’ve read the entire Family Group, {name}.",
  read: "You said, “{claim}” I checked.",
  retry: "Accha. Now try that again.",
  aside: "Go on, {name}. I’ve kept a plate for you.",
};
export const dadi = ["{name}, have you eaten?", "Come sit with me. I saved you the good paneer."];
export const endings = {
  food: "You made it to the paneer!",
  battery: "You fake a stomach ache and go home hungry",
  clock: "The paneer is finished",
};

export function personalize(text: string, name: string) {
  return text.replaceAll("{name}", () => name);
}
