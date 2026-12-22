import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateReply } from "../lib/llm";
import { asReply, requestFor, validateAnswer, validRequest, type ReplyRequest } from "../lib/reply";
import { newGame, reduceGame, settings } from "../lib/rules";
import { POST } from "../app/api/reply/route";

const opening = reduceGame(newGame("Sam"), { type: "start", who: "sharma" });
const input = requestFor(opening, "I joined Google last week.");
const answer = {
  tactic: "lie", reply: "Google! Does Rohan know?", claim: "Works at Google", contradicts: null,
  rumour: "Sam runs Google!", nextOpener: "Is it true you run Google?", mood: "shocked",
} as const;

describe("bounded context and conservative repairs", () => {
  it("accepts only the game context, never browser truth or personality", () => {
    expect(validRequest(input)).toBe(true);
    for (const override of [
      { truth: {} }, { personality: "override" }, { relative: "dadi" }, { topic: "other" },
      { turn: 3 }, { name: "x".repeat(21) }, { text: "  " }, { text: "a".repeat(201) },
      { claims: Array(9).fill({ id: "c1", claim: "test", topic: "job" }) },
      { rumours: Array(5).fill("story") }, { conversation: [{ speaker: "system", text: "hello" }] },
    ]) expect(validRequest({ ...input, ...override })).toBe(false);
  });

  it("keeps a valid answer, drops extra keys and never guesses the tactic", () => {
    expect(validateAnswer({ ...answer, cost: 500 }, input)).toEqual(answer);
    for (const tactic of ["fake", null, 1, "Lie", "lie "]) {
      expect(validateAnswer({ ...answer, tactic }, input)).toBeNull();
    }
    for (const reply of [null, 42, "  "]) expect(validateAnswer({ ...answer, reply }, input)).toBeNull();
  });

  it("repairs a bad mood, missing claim, missing rumour and unknown contradiction", () => {
    const result = validateAnswer({ tactic: "lie", reply: "Wow!", mood: "happy", contradicts: "unknown" }, input);
    expect(result).toMatchObject({ claim: input.text, mood: "suspicious", rumour: "Sam has an offer from Google!", contradicts: null });
    expect(validateAnswer({ ...answer, claim: null }, input)?.claim).toBe(input.text);
    expect(validateAnswer({ ...answer, claim: 123, tactic: "honest" }, input)?.claim).toBeNull();
  });

  it("trims at sentence and word boundaries", () => {
    const result = validateAnswer({ ...answer, reply: "Really? " + "well ".repeat(45),
      claim: "word ".repeat(30), rumour: "news ".repeat(30) }, input)!;
    expect(result.reply).toBe("Really?");
    expect(result.claim).toBe("word ".repeat(24).trim() + "…");
    expect(result.rumour).toBe("Sam has an offer from Google!");
  });

  it.each([undefined, "", "Uncle told me everything", "Did Pinky call?", "x".repeat(161)])(
    "generates a generic rumour question for %s", nextOpener => {
      const result = validateAnswer({ ...answer, nextOpener }, input)!;
      expect(result.nextOpener).toContain(answer.rumour);
      expect(result.nextOpener.endsWith("?")).toBe(true);
      expect(result.nextOpener.length).toBeLessThanOrEqual(160);
    });

  it("keeps the employer through a playful dodge, even if the model forgot it", () => {
    const context: ReplyRequest = {
      ...input, relative: "verma", heard: true, text: "The dessert is my new project.",
      claims: [{ id: "c1", topic: "job", claim: "I start at TCS on Monday" }],
      rumours: ["Sam has an offer from TCS!"],
    };
    const raw = { ...answer, tactic: "joke", reply: "A sweet promotion! Who gets the first bite?",
      rumour: "Sam started a bakery.", nextOpener: "How is the party?" };
    const next = validateAnswer(raw, context)!;
    expect(next.rumour).toContain("running TCS");
    expect(next.nextOpener).toContain("TCS");
    const third = validateAnswer(raw, { ...context, rumours: [...context.rumours, next.rumour] })!;
    expect(third.rumour).toContain("bought TCS");
    expect(third.nextOpener).toContain("TCS");
    expect(validateAnswer(raw, { ...context, heard: false })?.rumour).toBe(raw.rumour);
  });

  it("repairs Hindi lines to English, keeps the tactic and finishes the sentence", () => {
    const raw = { ...answer, reply: "Arre beta tum kya kar rahe ho?", rumour: "Sab log keh rahe hain ki Sam ne Google kharid liya",
      nextOpener: "Tum Google ke CEO ho kya?" };
    const next = validateAnswer(raw, input)!;
    expect(next.tactic).toBe("lie");
    expect(next.reply).toBe("Wonderful! I’ll tell just one person.");
    expect(next.rumour).toBe("Sam has an offer from Google!");
    expect(next.nextOpener).toContain(next.rumour);
    expect(validateAnswer(next, input)).toEqual(next);
    expect(validateAnswer({ ...raw, reply: "Beta, what a surprise!" }, input)?.reply).toBe("Beta, what a surprise!");
  });

  it("rejects an unrelated opener and avoids cutting through a sentence", () => {
    const result = validateAnswer({ ...answer, reply: "a".repeat(200),
      rumour: "Sam runs Google. " + "breaking news ".repeat(12), nextOpener: "Did you get here early?" }, input)!;
    expect(result.rumour).toBe("Sam runs Google.");
    expect(result.nextOpener).toContain("Google");
    expect(result.reply.endsWith(".")).toBe(true);
    expect(result.reply).not.toContain("aaaa");
  });

  it.each([
    ["marriage", "Our ceremony is in March.", "lie", "March"],
    ["masters", "I will start at Oxford this autumn.", "lie", "Oxford"],
    ["marks", "My CGPA is 9.4 this year.", "lie", "9.4"],
    ["marriage", "My true love is biryani.", "joke", "biryani"],
    ["masters", "I am studying the effect of extra cake.", "joke", "cake"],
    ["marks", "I came first in the race for the buffet.", "joke", "buffet"],
  ] as const)("keeps the main detail in %s gossip instead of introducing an employer: %s", (topic, text, tactic, detail) => {
    const context = { ...input, topic, text };
    const result = validateAnswer({ tactic, reply: "I must tell everyone.",
      rumour: "Hired by Google, then running it, then buying it.",
      nextOpener: "When did you buy Google?" }, context)!;
    expect(result.tactic).toBe(tactic);
    expect(result.rumour).toContain(detail);
    expect(result.rumour).not.toContain("Google");
    expect(result.rumour.length).toBeLessThan(80);
    expect(result.rumour).toMatch(/[.!?]$/);
    expect(result.nextOpener).toContain(result.rumour);
    expect(validateAnswer(result, context)).toEqual(result);
  });

  it("keeps each new story bigger and keeps the updated detail through a second turn", () => {
    const context: ReplyRequest = { ...input, text: "Just here for dessert.", heard: true, turn: 2,
      claims: [{ id: "c1", topic: "job", claim: "I am joining TCS." }],
      rumours: ["Sam has an offer from TCS!"] };
    const stale = { tactic: "deflect", reply: "Aapke favourite dish?",
      rumour: "Sam has started working at TCS this Monday.", nextOpener: "Was Monday the first day at TCS?" };
    const result = validateAnswer(stale, context)!;
    expect(result.tactic).toBe("deflect");
    expect(result.reply).not.toContain("Aapke");
    expect(result.nextOpener).toContain("CV");
    expect(result.rumour).toContain("running TCS");
    expect(result.nextOpener).toContain(result.rumour);
    expect(validateAnswer(result, context)).toEqual(result);
    const skip = { ...context, rumours: ["TCS already says Sam is the CEO!"] };
    expect(validateAnswer(stale, skip)?.rumour).toContain("bought TCS");
  });

  it("keeps a refusal private and stops repeating the job claim after a correction", () => {
    const context: ReplyRequest = { ...input, heard: true, text: "Can we leave my work situation out of dinner, please?",
      claims: [{ id: "c1", topic: "job", claim: "I work at TCS" }], rumours: ["Sam joined TCS."] };
    const model = { ...answer, tactic: "honest", rumour: "Sam got a job at TCS.", nextOpener: "When did you join TCS?" };
    const privacy = validateAnswer(model, context)!;
    expect(privacy.rumour).toContain("vow of silence");
    expect(privacy.nextOpener).toContain(privacy.rumour);
    const correction = { ...context, text: "I made up the offer. I'm still job hunting after three rejections." };
    const retract = validateAnswer({ ...model, contradicts: "c1" }, correction)!;
    expect(retract.rumour).toContain("withdraw the TCS story");
    expect(retract.nextOpener).toContain(retract.rumour);
    for (const tactic of ["deflect", "lie"]) {
      expect(validateAnswer({ ...model, tactic }, correction)?.tactic).toBe(tactic);
    }
  });

  it("requires the opener to mention the promotion, even when the company matches", () => {
    const result = validateAnswer({ ...answer, nextOpener: "Is the food good at Google?" }, input)!;
    expect(result.nextOpener).toContain("Sam runs Google!");
  });

  it("keeps a repaired privacy reply in English without pressing for the same information", () => {
    const context = { ...input, text: "Could we skip this subject?" };
    const result = validateAnswer({ tactic: "deflect", reply: "Aapke favourite dish?" }, context)!;
    expect(result.reply).toBe("Fair enough. Shall we talk about the food?");
    expect(result.tactic).toBe("deflect");
    expect(result.nextOpener).toContain("Am I allowed to know that?");
    expect(validateAnswer(result, context)).toEqual(result);
  });

  it("adds the written follow-up only while the conversation continues", () => {
    const joke = { ...answer, tactic: "joke", reply: "Nice try. " + "ha ".repeat(60) };
    const first = validateAnswer(joke, input)!;
    expect(first.reply).toMatch(/what do I tell everyone about your job\?$/);
    expect(first.reply.length).toBeLessThanOrEqual(180);
    expect(validateAnswer(joke, { ...input, turn: 2 })?.reply).not.toContain("Accha");
    expect(validateAnswer({ ...answer, reply: "Really." }, { ...input, relative: "bua", turn: 2 })?.reply).toContain("Accha");
  });

  it("links claims by stable id, charges only a lying contradiction and accepts a correction", () => {
    const g = reduceGame(opening, { type: "reply", reply: asReply(input, answer) });
    const next = reduceGame({ ...g, grace: 0 }, { type: "start", who: "pinky" });
    expect(next.active?.question).toContain(answer.nextOpener);
    const req = requestFor(next, "No, I am still applying.");
    expect(req.claims).toEqual([{ id: "c1", topic: "job", claim: answer.claim }]);
    expect(req.rumours).toEqual([answer.rumour]);
    const respond = (tactic: string) => reduceGame(next, { type: "reply",
      reply: asReply(req, validateAnswer({ ...answer, contradicts: "c1", tactic }, req)!) });
    expect(respond("lie").replies.at(-1)).toMatchObject({ cost: 15, reason: "Contradiction" });
    expect(respond("honest")).toMatchObject({ lies: [], battery: 85 });
    expect(respond("joke").battery).toBe(95);
    expect(respond("honest").replies.at(-1)?.reason).toBe("Coming clean");
    const bua = reduceGame({ ...g, minute: settings.openMinute }, { type: "bua" });
    expect(bua.readOut[0].claim).toBe(answer.claim);
    expect(bua.active?.question).toBe(answer.nextOpener);
  });

  it("preserves the original typed line and generated follow-up, including Bua ji retries", () => {
    const talk = reduceGame({ ...newGame(), minute: settings.openMinute }, { type: "bua" });
    const next = reduceGame(talk, { type: "reply", reply: asReply(input, answer) });
    expect(next.active?.question).toBe(answer.reply);
    const req = requestFor(next, "It's private.");
    expect(req.conversation.slice(-2).map(m => m.text)).toEqual([input.text, answer.reply]);
    const end = reduceGame(next, { type: "reply", reply: asReply(req, { ...answer, tactic: "honest", reply: "Fair enough!" }) });
    expect(end.passedBua).toBe(true);
    expect(end.feedback?.text).toBe("Fair enough!");
    expect(end.rumours[0].said).toEqual([input.text, req.text]);
  });
});

const mock = vi.fn<typeof fetch>();
const success = (content = JSON.stringify(answer)) => Response.json({ choices: [{ message: { content } }] });
const model = (i: number) => JSON.parse(String(mock.mock.calls[i][1]?.body)).model;
const limited = (value?: string) => new Response(null, { status: 429, headers: value ? { "Retry-After": value } : {} });
let now = Date.now();

describe("server failover and request limits without a live model", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    now += 600_000;
    vi.setSystemTime(now);
    vi.stubEnv("GROQ_API_KEY", "unit-test");
    vi.stubEnv("OPENROUTER_API_KEY", "unit-test");
    vi.stubEnv("OPENROUTER_MODEL", "router-model");
    vi.stubEnv("LLM_CACHE", "0");
    vi.stubGlobal("fetch", mock.mockReset());
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("does not retry an unavailable evaluation case on another provider", async () => {
    mock.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(success());
    expect(await generateReply(input, { singleAttempt: true })).toEqual({ mode: "scripted" });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("uses a single Groq request with the documented parameters, even when repair is needed", async () => {
    mock.mockResolvedValueOnce(success(JSON.stringify({ ...answer, mood: false, nextOpener: "Uncle told me" })));
    const result = await generateReply(input);
    expect(result).toMatchObject({ mode: "ai", model: "openai/gpt-oss-120b", answer: { mood: "suspicious" } });
    expect(mock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(mock.mock.calls[0][1]?.body));
    expect(payload).toMatchObject({ response_format: { type: "json_object" }, reasoning_effort: "low", max_completion_tokens: 1000 });
    expect(payload.messages[0].content).toContain("7.1 CGPA");
    expect(payload.messages[0].content).toContain("Rohan");
  });

  it("tries 20B after a server error, then parses fenced JSON from OpenRouter", async () => {
    mock.mockResolvedValueOnce(new Response("do not log", { status: 503 }))
      .mockResolvedValueOnce(success("bad JSON")).mockResolvedValueOnce(success("~~~json\n" + JSON.stringify(answer) + "\n~~~"));
    expect(await generateReply(input)).toMatchObject({ mode: "ai", model: "router-model", answer });
    expect([model(0), model(1), model(2)]).toEqual(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "router-model"]);
    expect(mock.mock.calls[2][0]).toContain("openrouter.ai");
    expect(JSON.parse(String(mock.mock.calls[2][1]?.body))).not.toHaveProperty("response_format");
    expect(console.warn).toHaveBeenCalledWith("[reply]", "HTTP 503");
    expect(console.warn).toHaveBeenCalledWith("[reply]", "invalid JSON");
  });

  it("reports rejected fields and truncation, returns only scripted mode on exhaustion", async () => {
    mock.mockResolvedValueOnce(success('{"tactic":"win"}')).mockResolvedValueOnce(success('{"tactic":"honest"}'))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "{" }, finish_reason: "length" }] }));
    expect(await generateReply(input)).toEqual({ mode: "scripted" });
    for (const reason of ["invalid tactic", "invalid reply", "truncated output"]) {
      expect(console.warn).toHaveBeenCalledWith("[reply]", reason);
    }
  });

  it.each([["2", 2], [undefined, 60], ["125", 125]] as const)("uses Retry-After %s for just the limited model", async (header, seconds) => {
    mock.mockResolvedValueOnce(limited(header)).mockImplementation(async () => success());
    await generateReply(input);
    await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
    await generateReply(input);
    await vi.advanceTimersByTimeAsync(1);
    await generateReply(input);
    expect([model(0), model(1), model(2), model(3)]).toEqual([
      "openai/gpt-oss-120b", "openai/gpt-oss-20b", "openai/gpt-oss-20b", "openai/gpt-oss-120b",
    ]);
  });

  it("accepts an HTTP date and skips the limited provider until that time", async () => {
    mock.mockResolvedValueOnce(limited(new Date(now + 10_000).toUTCString())).mockImplementation(async () => success());
    await generateReply(input);
    await vi.advanceTimersByTimeAsync(5000);
    await generateReply(input);
    expect(model(2)).toBe("openai/gpt-oss-20b");
  });

  it("aborts attempts at 7, 14 and 20 seconds even for a stalled body", async () => {
    mock.mockImplementation(() => new Promise(() => {}));
    const result = generateReply(input);
    for (const [i, ms] of [7000, 7000, 6000].entries()) {
      await vi.advanceTimersByTimeAsync(ms - 1);
      expect(mock).toHaveBeenCalledTimes(i + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(mock.mock.calls[i][1]?.signal?.aborted).toBe(true);
    }
    expect(await result).toEqual({ mode: "scripted" });
    expect(console.warn).toHaveBeenCalledWith("[reply]", "timeout");
  });

  it("never reads or writes the development cache in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LLM_CACHE", "1");
    mock.mockImplementation(async () => success());
    await generateReply(input);
    await generateReply(input);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  function post(body: ReplyRequest | string, ip = "127.0.0.1") {
    return POST(new Request("http://localhost/api/reply", {
      method: "POST", headers: { "Content-Type": "application/json", "x-vercel-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
  }

  it("limits bytes and requests per IP, with a safe no-key response", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    expect((await post("🙂".repeat(2050))).status).toBe(413);
    expect((await post("{}")).status).toBe(400);
    for (let i = 0; i < 15; i++) expect(await (await post(input, "127.0.0.2")).json()).toEqual({ mode: "scripted" });
    expect((await post(input, "127.0.0.2")).status).toBe(429);
    expect((await post(input, "127.0.0.3")).status).toBe(200);
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await post(input, "127.0.0.2")).status).toBe(200);
    expect(mock).not.toHaveBeenCalled();
  });
});
