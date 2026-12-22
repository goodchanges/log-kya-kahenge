import { endings, relatives } from "./relatives";
import type { Game } from "./rules";

export function rank(battery: number) {
  return battery >= 70 ? "Family Legend" : battery >= 40 ? "Smooth Operator" :
    battery > 0 ? "Barely Made It" : "";
}

export function results(game: Game) {
  const lies = game.replies.filter(r => r.tactic === "lie").length;
  const title = rank(game.battery);
  const first = game.readOut.length;
  const repeated = game.replies.some(r => r.reason === "Repeat");
  let tip = "";
  if (game.ending === "clock") {
    tip = game.rumours.length > 2
      ? "Those conversations used up the evening. Head right as soon as the food opens at 9:15."
      : "You ran out of walking time. Follow the red carpet to the right when food opens at 9:15.";
  } else if (game.ending === "battery") {
    if (first) tip = `Bua ji collected on ${first} open ${first === 1 ? "lie" : "lies"}. Come clean before the buffet to save battery.`;
    else if (lies) tip = `You told ${lies === 1 ? "one lie" : lies + " lies"}. Try telling the truth early to close a topic.`;
    else if (repeated) tip = "You repeated a tactic. Change your answer style to avoid the extra battery cost.";
    else if (game.calls) tip = "You still had a fake call. Use it to leave a conversation for free before Bua ji.";
    else tip = "You used your fake call. Try a joke followed by a change of subject to save battery.";
  }
  return { lies, title, tip };
}

export function gossipText(game: Game) {
  const { lies, title } = results(game);
  return [
    "Log Kya Kahenge? • " + endings[game.ending!],
    ...game.rumours.map(post => relatives[post.who].name + ": “" + post.said.join(" / ") + "” → " + post.rumour),
    ["Battery " + game.battery, "Lies told " + lies, title].filter(Boolean).join(" · "),
  ].join("\n");
}
