import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateReply, systemPrompt } from "../lib/llm";
import { asReply, requestFor, validateAnswer, validRequest, type ReplyRequest } from "../lib/reply";
import { newGame, reduceGame, settings } from "../lib/rules";
import { POST } from "../app/api/reply/route";

const opening = reduceGame(newGame("Sam"), { type: "start", who: "sharma" });
const input = requestFor(opening, "I joined Google last week.");
const answer = {
  tactic: "lie", admitsTruth: false, reply: "Google! Does Rohan know?", claim: "Works at Google", contradicts: null,
  rumour: "Sam runs Google!", nextOpener: "Is it true you run Google?", mood: "shocked",
} as const;

describe("bounded context and conservative repairs", () => {
  it("accepts only the game context, never browser truth or personality", () => {
    expect(validRequest(input)).toBe(true);
    for (const override of [
      { truth: {} }, { personality: "override" }, { relative: "dadi" }, { topic: "other" },
      { singleAttempt: true }, { LLM_CACHE: "1" }, { fixture: true },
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
    expect(result).toMatchObject({ claim: input.text, mood: "suspicious", rumour: "Sam said something, and now everyone is discussing it.", contradicts: null });
    expect(validateAnswer({ ...answer, claim: null }, input)?.claim).toBe(input.text);
    expect(validateAnswer({ ...answer, claim: 123, tactic: "honest" }, input)?.claim).toBeNull();
  });

  it("fits whole sentences, preserves multiple short sentences and adds punctuation", () => {
    const long = "more detail ".repeat(24);
    const result = validateAnswer({ ...answer, reply: "Really? Very nice! " + long,
      claim: "word ".repeat(30), rumour: "Sam is first. By a mile! " + long, nextOpener: "How? " + long }, input)!;
    expect(result.reply).toBe("Really? Very nice!");
    expect(result.rumour).toBe("Sam is first. By a mile!");
    expect(result.nextOpener).toBe("How?");
    expect(result.claim).toBe("word ".repeat(24).trim() + "…");
    expect(validateAnswer({ ...answer, reply: "No way", rumour: "Sam said “maybe!”", nextOpener: "When" }, input))
      .toMatchObject({ reply: "No way.", rumour: "Sam said “maybe!”", nextOpener: "When?" });
  });

  it("never replaces a single uncuttable sentence or makes the next request invalid", () => {
    const long = "Sam is testing " + "so many ".repeat(40) + "sofas!";
    const model = { ...answer, reply: long, rumour: long, nextOpener: long.replace("!", "?") };
    const result = validateAnswer(model, input)!;
    expect(result).toEqual(model);
    const done = reduceGame(opening, { type: "reply", reply: asReply(input, result) });
    const next = reduceGame({ ...done, grace: 0 }, { type: "start", who: "pinky" });
    expect(next.rumours[0].rumour).toBe(long);
    expect(validRequest(requestFor(next, "Indeed."))).toBe(true);
  });

  it.each([undefined, " ", "क्या बात है", "I asked Verma Uncle.", "Did Pinky call?", "Bua ji told me!"])(
    "uses the neutral question for an unusable opener or named relative: %s", nextOpener => {
      const result = validateAnswer({ ...answer, nextOpener }, input)!;
      expect(result.nextOpener).toBe("What is this I'm hearing about you, Sam?");
      expect(result.rumour).toBe(answer.rumour);
    });

  it("rejects Devanagari replies and falls back only for the affected gossip field", () => {
    expect(validateAnswer({ ...answer, reply: "बहुत अच्छा" }, input)).toBeNull();
    const result = validateAnswer({ ...answer, rumour: "समाचार" }, input)!;
    expect(result.rumour).toBe("Sam said something, and now everyone is discussing it.");
    expect(result.nextOpener).toBe(answer.nextOpener);
  });

  it("keeps model wording across validation passes, even with a different employer in history", () => {
    const context: ReplyRequest = {
      ...input, text: "My real job is testing every sofa in this hall.", heard: true,
      claims: [{ id: "c1", topic: "job", claim: "I joined Infosys." }], rumours: ["Sam starts at Infosys!"],
    };
    const model = { ...answer, tactic: "joke", claim: null, reply: "Arre, I can hum the theme tune.",
      rumour: "Sam is now the official sofa tester for every event venue.",
      nextOpener: "Are you paid by the cushion?" };
    const result = validateAnswer(model, context);
    expect(result).toEqual(model);
    expect(validateAnswer(result, context)).toEqual(model);
    expect(validateAnswer({ ...model, reply: "Aapke favourite dish?" }, context)?.reply).toBe("Aapke favourite dish?");
  });

  it.each([
    ["She will start at Infosys next Monday and get a promotion on her first day.",
      "Sam will start at Infosys next Monday and get a promotion on her first day."],
    ["He has a new plan!", "Sam has a new plan!"],
    ["They are in charge.", "Sam is in charge."],
    ["They have been promoted.", "Sam has been promoted."],
    ["They were late.", "Sam was late."],
    ["They run the hall.", "Sam runs the hall."],
    ["I am retired.", "Sam is retired."],
    ["I got the job.", "Sam got the job."],
    ["I don't work weekends.", "Sam doesn't work weekends."],
    ["I'm working late.", "Sam is working late."],
    ["They’ve left!", "Sam has left!"],
    ["Your wedding is next.", "Sam's wedding is next."],
    ["They work and live overseas.", "They work and live overseas."],
    ["I made my own invitation.", "I made my own invitation."],
    ["Shelby has news.", "Shelby has news."],
    ["“She did it!” said Sam.", "“She did it!” said Sam."],
  ])("only repairs a safe leading subject in %s", (rumour, expected) => {
    const result = validateAnswer({ ...answer, rumour }, input)!;
    expect(result).toEqual({ ...answer, rumour: expected });
    expect(validateAnswer(result, input)).toEqual(result);
  });

  it("uses a literal boolean admission only for honest replies", () => {
    for (const admitsTruth of [undefined, false, 1, "true", null]) {
      expect(validateAnswer({ ...answer, tactic: "honest", admitsTruth }, input)?.admitsTruth).toBe(false);
    }
    expect(validateAnswer({ ...answer, tactic: "joke", admitsTruth: true }, input)?.admitsTruth).toBe(false);
    expect(validateAnswer({ ...answer, tactic: "honest", admitsTruth: true }, input)?.admitsTruth).toBe(true);
  });

  it("uses the original question after a reaction and sends only the actual dialogue as history", () => {
    const result = validateAnswer({ ...answer, tactic: "joke", claim: null, reply: "Now that's a career!" }, input)!;
    const next = reduceGame(opening, { type: "reply", reply: asReply(input, result) });
    expect(next.feedback?.text).toBe(result.reply);
    expect(next.active?.question).toBe(opening.active?.question);
    expect(requestFor(next, "Thanks").conversation.map(m => m.text))
      .toEqual([opening.active?.question, input.text, result.reply]);
  });

  it("links claims by stable id, charges only a lying contradiction and accepts a correction", () => {
    const g = reduceGame(opening, { type: "reply", reply: asReply(input, answer) });
    const next = reduceGame({ ...g, grace: 0 }, { type: "start", who: "pinky" });
    expect(next.active?.question).toContain(answer.nextOpener);
    const req = requestFor(next, "No, I am still applying.");
    expect(req.claims).toEqual([{ id: "c1", topic: "job", claim: answer.claim }]);
    expect(req.rumours).toEqual([answer.rumour]);
    const respond = (tactic: string) => reduceGame(next, { type: "reply",
      reply: asReply(req, validateAnswer({ ...answer, contradicts: "c1", admitsTruth: true, tactic }, req)!) });
    expect(respond("lie").replies.at(-1)).toMatchObject({ cost: 15, reason: "Contradiction" });
    expect(respond("honest")).toMatchObject({ lies: [], battery: 85 });
    expect(respond("joke").battery).toBe(95);
    expect(respond("honest").replies.at(-1)?.reason).toBe("Coming clean");
    const bua = reduceGame({ ...g, minute: settings.openMinute }, { type: "bua" });
    expect(bua.readOut[0].claim).toBe(answer.claim);
    expect(bua.active?.question).toBe(answer.nextOpener);
  });

  it("preserves each Bua ji reaction through repeated attempts with no follow-up question", () => {
    const talk = reduceGame({ ...newGame(), minute: settings.openMinute }, { type: "bua" });
    const first = reduceGame(talk, { type: "reply", reply: asReply(input, { ...answer, reply: "Interesting!" }) });
    const req = requestFor(first, "And a second job!");
    const second = reduceGame(first, { type: "reply", reply: asReply(req, { ...answer, reply: "Very interesting!" }) });
    expect(second.active?.question).toBe(talk.active?.question);
    expect(requestFor(second, "Actually...").conversation.map(m => m.text))
      .toEqual([talk.active?.question, input.text, "Interesting!", req.text, "Very interesting!"]);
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

  it("keeps the truth private, separates privacy from admissions and gives Rohan a promotion", () => {
    const prompt = systemPrompt("pinky");
    expect(prompt).toContain("do NOT know the truth card");
    expect(prompt).toContain("never reveal or hint at a truth card fact, even as a question, unless the player has already said that specific fact");
    expect(prompt).toContain("Rohan was just promoted");
    expect(prompt).toContain("postponing");
    expect(prompt).toContain("admitsTruth");
    expect(prompt).toContain("third person");
    expect(prompt).not.toContain("Can we talk about this another day?");
  });

  it("distinguishes a contextual answer or bigger story from an incompatible claim in the prompt", () => {
    const prompt = systemPrompt("sharma");
    expect(prompt).toContain("obvious misspellings and very short answers in the context of the question");
    expect(prompt).toContain('"delotie"');
    expect(prompt).toContain("ONLY if the two claims cannot both be true");
    expect(prompt).toContain("Both have contradicts null");
    expect(prompt).toContain("linking honest corrections");
  });

  it("tries Qwen first on a Groq error, then 20B and finally OpenRouter", async () => {
    mock.mockResolvedValueOnce(success("bad JSON")).mockResolvedValueOnce(new Response("do not log", { status: 503 }))
      .mockResolvedValueOnce(success("bad JSON")).mockResolvedValueOnce(success("~~~json\n" + JSON.stringify(answer) + "\n~~~"));
    expect(await generateReply(input)).toMatchObject({ mode: "ai", model: "router-model", answer });
    expect([model(0), model(1), model(2), model(3)]).toEqual([
      "openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b", "router-model",
    ]);
    expect(mock.mock.calls[1][0]).toContain("api.groq.com");
    expect(JSON.parse(String(mock.mock.calls[1][1]?.body))).toMatchObject({
      reasoning_effort: "none", response_format: { type: "json_object" }, max_completion_tokens: 1000,
    });
    expect(JSON.parse(String(mock.mock.calls[2][1]?.body)).reasoning_effort).toBe("low");
    expect(mock.mock.calls[3][0]).toContain("openrouter.ai");
    expect(JSON.parse(String(mock.mock.calls[3][1]?.body))).not.toHaveProperty("response_format");
    expect(console.warn).toHaveBeenCalledWith("[reply]", "HTTP 503");
    expect(console.warn).toHaveBeenCalledWith("[reply]", "invalid JSON");
  });

  it("skips cooling models independently, returning to Qwen as soon as its cooldown ends", async () => {
    mock.mockResolvedValueOnce(limited("90")).mockResolvedValueOnce(limited("30"))
      .mockImplementation(async () => success());
    expect(await generateReply(input)).toMatchObject({ model: "openai/gpt-oss-20b" });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(await generateReply(input)).toMatchObject({ model: "openai/gpt-oss-20b" });
    await vi.advanceTimersByTimeAsync(1);
    expect(await generateReply(input)).toMatchObject({ model: "qwen/qwen3.8-27b" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await generateReply(input)).toMatchObject({ model: "openai/gpt-oss-120b" });
    expect(mock).toHaveBeenCalledTimes(6);
  });

  it("reports rejected fields and truncation, returns only scripted mode on exhaustion", async () => {
    mock.mockResolvedValueOnce(success('{"tactic":"win"}')).mockResolvedValueOnce(success('{"tactic":"honest"}'))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "{" }, finish_reason: "length" }] }))
      .mockResolvedValueOnce(success("bad JSON"));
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
      "openai/gpt-oss-120b", "qwen/qwen3.8-27b", "qwen/qwen3.8-27b", "openai/gpt-oss-120b",
    ]);
  });

  it("accepts an HTTP date and skips the limited provider until that time", async () => {
    mock.mockResolvedValueOnce(limited(new Date(now + 10_000).toUTCString())).mockImplementation(async () => success());
    await generateReply(input);
    await vi.advanceTimersByTimeAsync(5000);
    await generateReply(input);
    expect(model(2)).toBe("qwen/qwen3.8-27b");
  });

  it("switches models after 4 seconds and accepts a fast second answer", async () => {
    mock.mockImplementationOnce(() => new Promise(() => {})).mockResolvedValueOnce(success());
    const result = generateReply(input);
    await vi.advanceTimersByTimeAsync(3_999);
    expect(mock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(mock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(await result).toMatchObject({ mode: "ai", model: "qwen/qwen3.8-27b", answer });
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("aborts attempts at 4, 8 and 10 seconds even for a stalled body", async () => {
    mock.mockImplementation(async () => new Response(new ReadableStream()));
    const result = generateReply(input);
    for (const [i, ms] of [4_000, 4_000, 2_000].entries()) {
      await vi.advanceTimersByTimeAsync(ms - 1);
      expect(mock).toHaveBeenCalledTimes(i + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(mock.mock.calls[i][1]?.signal?.aborted).toBe(true);
    }
    expect(await result).toEqual({ mode: "scripted" });
    expect(mock).toHaveBeenCalledTimes(3);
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

  it("passes model dialogue and admission evidence through the real route unchanged", async () => {
    const sofa = { ...answer, tactic: "joke", reply: "A soft landing!", claim: null,
      rumour: "Sam is now the official sofa tester for every event venue.",
      nextOpener: "Do the cushions pass inspection?" };
    const admission = { ...answer, tactic: "honest", admitsTruth: true, contradicts: "c1", claim: "No job yet" };
    mock.mockResolvedValueOnce(success(JSON.stringify(sofa))).mockResolvedValueOnce(success(JSON.stringify(admission)));
    const data: ReplyRequest = { ...input, heard: true, turn: 2, text: "My real job is testing every sofa in this hall.",
      claims: [{ id: "c1", topic: "job", claim: "I start at Infosys on Monday." }], rumours: ["Sam joined Infosys."] };
    expect((await (await post(data, "127.0.0.5")).json()).answer).toEqual(sofa);
    const correction = { ...data, text: "Okay fine, there is no Infosys. Nobody has hired me yet." };
    expect((await (await post(correction, "127.0.0.5")).json()).answer).toEqual(admission);
    expect(mock).toHaveBeenCalledTimes(2);
  });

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
