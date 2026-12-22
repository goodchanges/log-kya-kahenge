import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  // Default to written replies. Individual tests can register a fixed dialogue fixture.
  await page.route("**/api/reply", route => route.fulfill({ json: { mode: "scripted" } }));
  errors.length = 0;
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => {
    if (msg.type() === "error") errors.push(msg.text() + " " + msg.location().url);
  });
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
});

test.afterEach(async ({ page }) => {
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy();
});

const choices = (page: Page) => page.locator(".choices button");
const conversation = (page: Page) => page.getByRole("region", { name: "Conversation" });
const lastWord = (page: Page) => page.getByRole("region", { name: "Last word" });

async function proceed(page: Page, touch = false) {
  const panel = lastWord(page);
  await expect(panel).toBeVisible();
  await expect(panel.locator("h2")).not.toBeEmpty();
  await expect(panel.locator(".last-post p")).not.toBeEmpty();
  const button = panel.getByRole("button", { name: "Continue" });
  await expect(button).toBeInViewport();
  if (touch) await button.tap();
  else await page.keyboard.press("Enter");
  await expect(panel).toHaveCount(0);
}

const speaker = (page: Page) => page.locator(".speaker span");
const honest = /Three rejections|It’s 7.1|single and not|still deciding|plans private/;

const replyBox = (page: Page) => page.getByRole("textbox", { name: "Your reply" });

async function backup(page: Page, touch = false) {
  if (!await replyBox(page).count()) return;
  const text = "that's a fact";
  await replyBox(page).fill(text);
  if (touch) await page.getByRole("button", { name: "Send reply" }).tap();
  else await replyBox(page).press("Enter");
  await expect(conversation(page).getByRole("alert")).toContainText("Backup mode");
  await expect(page.locator(".unsent")).toContainText(text);
  await expect(choices(page)).toHaveCount(4);
}

async function greet(page: Page, touch = false, written = true) {
  const enter = page.getByRole("button", { name: "Enter the wedding" });
  if (touch) await enter.tap();
  else await enter.press("Enter");
  await page.clock.runFor(3000);
  await expect(speaker(page)).toHaveText("Sharma Aunty");
  await expect(page.locator(".food-time")).toHaveText("Food opens 9:15 PM");
  await expect(replyBox(page)).toBeVisible();
  if (!written) return;
  await backup(page, touch);
  await expect(choices(page)).toHaveCount(4);
  await expect(conversation(page)).not.toContainText(/joke|deflect|honest|lie\b/i);
  await expect(page.locator("meter")).toHaveAttribute("value", "100");
}

async function keyChoice(page: Page, line: RegExp) {
  await backup(page);
  const choice = choices(page).filter({ hasText: line });
  await expect(choice).toHaveCount(1);
  await page.keyboard.press(await choice.locator("kbd").innerText());
}

// Each approach interrupts walking. Resume through the real controls each time.
async function walkRight(page: Page, touch = false) {
  if (touch) {
    const box = (await page.locator("canvas").boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * 0.95, box.y + box.height * 0.5);
  } else await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  if (!touch) await page.keyboard.up("ArrowRight");
  await backup(page, touch);
}

async function win(page: Page, touch = false) {
  for (let i = 0; i < 5; i++) {
    const final = await speaker(page).innerText() === "Bua ji";
    if (final) await expect(page.getByRole("button", { name: /Fake call/ })).toBeDisabled();
    if (touch) await choices(page).filter({ hasText: honest }).tap();
    else await keyChoice(page, honest);
    await expect(page.getByRole("status")).toContainText("Honest: battery");
    await proceed(page, touch);
    if (i === 0) {
      await page.clock.fastForward(105000);
      await expect(page.locator(".food-time")).toHaveText("Food is open!");
    }
    if (final) {
      // The hint and character positions update together on the next frame.
      await page.clock.runFor(32);
      await expect(page.getByText(/Clock stopped/)).toBeVisible();
      await page.clock.fastForward(360000);
    }
    await walkRight(page, touch);
    if (final) break;
  }
  await page.clock.runFor(3100);
  await expect(page.getByRole("heading", { name: /made it to the paneer/ })).toBeVisible();
  await expect(page.getByText(/Have you eaten, beta\?/)).toBeVisible();
  await expect(page.locator("tbody tr").first()).toContainText("Three rejections");
  await expect(page.locator("tbody tr").first()).toContainText("Three companies");
}

test("keyboard plays to Dadi, opens the truth card and fully resets", async ({ page }) => {
  await page.getByLabel("Your name").fill("Ari");
  await greet(page);
  await expect(conversation(page)).toContainText("Arre, Ari!");
  await page.keyboard.press("t");
  await expect(page.getByRole("dialog")).toContainText("7.1 CGPA");
  await page.keyboard.press("Escape");
  await win(page);
  await page.getByRole("button", { name: "Play again" }).press("Enter");
  await expect(page.getByLabel("Your name")).toHaveValue("");
  await greet(page);
  await expect(conversation(page)).toContainText("Arre, Beta!");
  await expect(page.getByRole("log")).toContainText("All quiet");
  await expect(page.getByRole("button", { name: /Fake call/ })).toBeEnabled();
});

test("lies cost battery at Bua ji and repeated lies send you home", async ({ page }) => {
  await greet(page);
  for (let i = 0; i < 4; i++) {
    if (await speaker(page).innerText() === "Bua ji") break;
    await choices(page).filter({ hasText: /final interview|9.8|engaged|scholarship/ }).click();
    await proceed(page);
    if (i === 0) {
      await page.keyboard.down("s");
      await page.clock.runFor(2100);
      await page.keyboard.up("s");
      await expect(page.getByText(/until someone knocks/)).toBeVisible();
      await page.clock.fastForward(16000);
      await expect(page.getByText(/Knock, knock/)).toBeVisible();
      await page.clock.fastForward(90000);
      await page.keyboard.down("w");
      await page.clock.runFor(1200);
      await page.keyboard.up("w");
    }
    await walkRight(page);
  }
  await expect(speaker(page)).toHaveText("Bua ji");
  await expect(page.locator(".charges")).toContainText("I checked");
  for (let i = 0; i < 4 && await conversation(page).count(); i++) {
    await choices(page).filter({ hasText: /final interview|9.8|engaged|scholarship/ }).click();
  }
  await proceed(page);
  await expect(page.getByRole("heading", { name: /stomach ache/ })).toBeVisible();
  await expect(page.locator(".final-stats")).toContainText("Battery left 0");
});

test("joke, fake call, visibility pause, and closing time", async ({ page }) => {
  await greet(page);
  await page.clock.fastForward(360000);
  await expect(page.locator(".time")).toContainText("8:30 PM");
  await choices(page).filter({ hasText: /Full-time at the buffet/ }).click();
  await expect(page.getByRole("status")).toContainText("Joke: battery −5");
  await page.getByRole("button", { name: /Fake call/ }).click();
  await expect(page.getByRole("log")).toContainText("important call");
  await expect(page.locator(".time")).toContainText("8:30 PM");
  await proceed(page);
  await expect(page.locator(".time")).toContainText("8:40 PM");
  await expect(page.getByRole("button", { name: /Call used/ })).toBeDisabled();
  const visibility = async (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await visibility(true);
  await page.clock.fastForward(360000);
  await visibility(false);
  await page.clock.runFor(100);
  await expect(page.locator(".time")).toContainText("8:40 PM");
  await page.keyboard.down("ArrowDown");
  await page.clock.runFor(2000);
  await page.keyboard.up("ArrowDown");
  await expect(page.getByText(/until someone knocks/)).toBeVisible();
  await page.clock.fastForward(238000);
  await expect(page.getByRole("heading", { name: "The paneer is finished" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("td").first()).toContainText("Great benefits");
  await expect(page.locator("td").first()).toContainText("take this call");
});

test.describe("375px touch screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test("taps through a full game without a keyboard", async ({ page }) => {
    const explanation = "For tonight, this is your life. Say anything else and it's a lie.";
    await expect(page.locator(".truth h2 + p")).toHaveText(explanation);
    await greet(page, true);
    await expect(choices(page).last()).toBeInViewport();
    await page.getByRole("button", { name: /Truth card/ }).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    const card = page.getByRole("dialog").getByText(explanation);
    await expect(card).toBeInViewport({ ratio: 1 });
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Close truth card" }).tap();
    await win(page, true);
    await page.getByRole("button", { name: "Play again" }).tap();
    await expect(page.getByText("Enter the wedding")).toBeVisible();
  });
});

test("the final line holds the hall for three seconds, excluding time in a dialog", async ({ page }) => {
  await greet(page);
  await keyChoice(page, honest);
  const panel = lastWord(page);
  await expect(panel.locator("h2")).toContainText("Keep trying.");
  await expect(panel.locator(".last-post p")).toContainText("Three companies");
  await expect(panel.getByRole("status")).toContainText("Topic closed");
  const pixels = () => page.locator("canvas").evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const before = await pixels();
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(2500);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("t");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.runFor(4000);
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  await expect(page.locator(".time")).toHaveText("8:30 PM");
  expect(await pixels() === before).toBe(true);
  await page.clock.runFor(600);
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".time")).toHaveText("8:40 PM");
  await expect(page.getByText(/Safe for 3s/)).toBeVisible();
});

test("the truth card freezes the clock, a moving player and patrolling relatives", async ({ page }) => {
  await greet(page);
  await keyChoice(page, honest);
  await proceed(page);
  const canvas = page.locator("canvas");
  await canvas.click({ position: { x: 110, y: 100 } });
  await page.clock.runFor(300);
  await page.keyboard.press("t");
  await expect(page.getByRole("dialog")).toBeVisible();
  const pixels = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const before = await pixels();
  await page.clock.runFor(8000);
  await expect(page.locator(".time")).toHaveText("8:40 PM");
  expect(await pixels() === before).toBe(true);
  await page.keyboard.press("Escape");
  await page.clock.runFor(3200);
  await expect(page.locator(".time")).toHaveText("8:41 PM");
  expect(await pixels() === before).toBe(false);
});

test("text fields own T, F, reply numbers, WASD and arrows", async ({ page }) => {
  await greet(page);
  await page.evaluate(() => {
    const field = document.createElement("textarea");
    document.body.append(field);
    field.focus();
  });
  await page.keyboard.type("tf1234wasd");
  await expect(page.locator("textarea")).toHaveValue("tf1234wasd");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(speaker(page)).toHaveText("Sharma Aunty");
  await expect(page.getByRole("button", { name: /Fake call/ })).toBeEnabled();
  await choices(page).filter({ hasText: honest }).click();
  await proceed(page);
  const field = page.locator("textarea");
  await field.focus();
  const player = () => page.locator("canvas").evaluate(el => {
    const ctx = (el as HTMLCanvasElement).getContext("2d")!;
    return Array.from(ctx.getImageData(58, 294, 12, 12).data);
  });
  await page.clock.runFor(50);
  const initial = await player();
  for (const key of ["d", "ArrowRight", "s", "ArrowDown", "a", "ArrowLeft", "w", "ArrowUp"]) {
    await page.keyboard.down(key);
    await page.clock.runFor(300);
    await page.keyboard.up(key);
    expect(await player()).toEqual(initial);
  }
  await expect(field).toBeFocused();
});

test("an early trip to Bua ji is free and the opening is announced", async ({ page }) => {
  await greet(page);
  for (let i = 0; i < 4; i++) {
    await keyChoice(page, honest);
    await proceed(page);
    const battery = await page.locator("meter").getAttribute("value");
    await walkRight(page);
    if (!await conversation(page).count()) {
      await expect(page.getByRole("status")).toContainText("Food isn’t ready yet, Beta");
      await expect(page.locator("meter")).toHaveAttribute("value", battery!);
      await expect(page.locator(".post")).toHaveCount(i + 1);
      await expect(page.locator(".food-time")).toHaveText("Food opens 9:15 PM");
      // Walk away from the counter and out of the last patrol's reach.
      await page.keyboard.down("ArrowDown");
      await page.clock.runFor(2400);
      await page.keyboard.up("ArrowDown");
      if (await conversation(page).count()) {
        await keyChoice(page, honest);
        await proceed(page);
      }
      await page.clock.fastForward(76000);
      await expect(page.locator(".food-time")).toHaveText("Food is open!");
      await expect(page.getByText(/Food isn’t ready/)).toHaveCount(0);
      return;
    }
  }
  throw new Error("Never reached the early gate");
});

test("Pinky Didi hears Sharma Aunty’s Bangalore rumour on a direct walk", async ({ page }) => {
  await greet(page);
  await keyChoice(page, /final interview/);
  await proceed(page);
  await expect(page.getByRole("log")).toContainText("got the job in Bangalore");
  await walkRight(page);
  await expect(speaker(page)).toHaveText("Pinky Didi");
  await expect(conversation(page)).toContainText("buying a flat in Bangalore");
  await expect(page.locator(".post")).toHaveCount(1);
});

const live = {
  mode: "ai", model: "fixture", answer: {
    reply: "Wait until Rohan hears about that.", tactic: "lie", claim: "Joined Google", contradicts: null,
    rumour: "Sam bought Google <b>today</b>!", nextOpener: "Did you buy Google today?", mood: "shocked",
  },
};

test("real text field, double Enter, plain text and the exact highlighted rumour", async ({ page }) => {
  const requests: Record<string, unknown>[] = [];
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/reply", async route => {
    requests.push(route.request().postDataJSON());
    await ready;
    await route.fulfill({ json: live });
  });
  await page.getByLabel("Your name").fill("Sam");
  await greet(page, false, false);
  await replyBox(page).focus();
  await page.keyboard.type("that's a fact");
  await expect(replyBox(page)).toHaveValue("that's a fact");
  await page.keyboard.type(" 1234wasd");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Fake call/ })).toBeEnabled();
  await replyBox(page).fill("I work at Google.");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Sharma Aunty adjusts her glasses...")).toBeVisible();
  await expect(page.getByRole("button", { name: /Fake call/ })).toBeDisabled();
  release();
  await expect(page.getByRole("status")).toContainText("Lie. 1 open lie: −25 at Bua ji.");
  await expect(lastWord(page).locator("h2")).toHaveText(live.answer.reply);
  await expect(lastWord(page).locator(".last-post p")).toHaveText(live.answer.rumour);
  await lastWord(page).getByRole("button", { name: "Continue" }).click();
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({ relative: "sharma", name: "Sam", turn: 1, text: "I work at Google." });
  expect(requests[0]).not.toHaveProperty("truth");
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  await page.keyboard.up("ArrowRight");
  await expect(speaker(page)).toHaveText("Pinky Didi");
  await expect(conversation(page)).toContainText(live.answer.nextOpener);
  await expect(page.locator(".post[data-heard=true]")).toContainText(live.answer.rumour);
  await expect(page.locator(".post b")).toHaveCount(0);
  await replyBox(page).fill("I am still applying.");
  await replyBox(page).press("Enter");
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toMatchObject({
    relative: "pinky", topic: "job", claims: [{ id: "c1", topic: "job", claim: "Joined Google" }],
    rumours: [live.answer.rumour], heard: true,
  });
});

test("five long rumours scroll inside the desktop chat and the cited rumour stays visible", async ({ page }) => {
  await page.setViewportSize({ width: 1211, height: 768 });
  const log = page.getByRole("log");
  const rumours = Array.from({ length: 5 }, (_, i) =>
    `Sam has reserved table ${i + 1} for the entire wedding band and all their cousins!`);
  let turn = 0;
  await page.route("**/api/reply", route => route.fulfill({ json: { ...live, answer: {
    ...live.answer, tactic: turn === 4 ? "honest" : "rude", claim: null,
    rumour: rumours[turn++], nextOpener: "Who else is at your table?",
  } } }));
  await greet(page, false, false);

  const checkLayout = async () => {
    const hall = (await page.locator(".hall").boundingBox())!;
    const chat = (await page.locator("aside.group").boundingBox())!;
    expect(Math.abs(chat.height - hall.height)).toBeLessThanOrEqual(10);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && scrollY === 0)).toBe(true);
  };
  for (const [i, rumour] of rumours.entries()) {
    if (i) {
      const highlighted = log.locator(".post[data-heard=true] p");
      await expect(highlighted).toHaveText(rumours[i - 1]);
      await expect(highlighted).toBeInViewport({ ratio: 1 });
      await checkLayout();
    }
    await replyBox(page).fill("That's my table.");
    await replyBox(page).press("Enter");
    await expect(log.locator(".post")).toHaveCount(i + 1);
    const newest = log.locator(".post").last().locator("p");
    await expect(newest).toHaveText(rumour);
    await expect(newest).toBeInViewport({ ratio: 1 });
    await checkLayout();
    await proceed(page);
    await checkLayout();
    if (i === 4) break;
    // Read older posts before the next guest calls out the latest one.
    await log.evaluate(el => { el.scrollTop = 0; });
    if (i < 3) await page.clock.fastForward(15_000);
    else {
      await page.clock.fastForward(30_000);
      await page.keyboard.down("ArrowRight");
      await page.clock.runFor(6_600);
      await page.keyboard.up("ArrowRight");
    }
  }
  expect(await log.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
});

test("a stalled reply updates at 4 seconds and offers written replies with the draft at 12", async ({ page }) => {
  await page.route("**/api/reply", () => { /* Leave the request unanswered until the browser aborts it. */ });
  await greet(page, false, false);
  const draft = "Can we talk after dinner?";
  const hint = page.locator(".reply-hint");
  await replyBox(page).fill(draft);
  await replyBox(page).press("Enter");
  await page.clock.fastForward(3_999);
  await expect(hint).toContainText("Sharma Aunty adjusts her glasses");
  await page.clock.fastForward(1);
  await expect(hint).toContainText("Still thinking");
  await page.clock.fastForward(7_999);
  await expect(replyBox(page)).toHaveValue(draft);
  await expect(choices(page)).toHaveCount(0);
  await page.clock.fastForward(1);
  await expect(conversation(page).getByRole("alert")).toContainText("Backup mode");
  await expect(page.locator(".unsent")).toContainText(draft);
  await expect(choices(page)).toHaveCount(4);
  await keyChoice(page, honest);
  await proceed(page);
});

test("a model follow-up appears once, then a failed second reply leaves the draft unsent", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/reply", async route => {
    const json = ++calls === 1
      ? { ...live, answer: { ...live.answer, tactic: "joke", reply: "Very funny. Is it paid?", claim: null } }
      : { mode: "scripted" };
    await route.fulfill({ json });
  });
  await greet(page, false, false);
  await replyBox(page).fill("I'm CEO of napping");
  await replyBox(page).press("Enter");
  await expect(page.getByText("Very funny. Is it paid?", { exact: true })).toHaveCount(1);
  await expect(page.getByRole("status")).toContainText("Joke: battery −5");
  await backup(page);
  await choices(page).filter({ hasText: honest }).click();
  await proceed(page);
  await expect(page.locator("meter")).toHaveAttribute("value", "85");
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  await page.keyboard.up("ArrowRight");
  await expect(replyBox(page)).toBeVisible();
  await expect(replyBox(page)).toHaveValue("");
  expect(calls).toBe(2);
});

test("a dessert joke preserves the TCS claim and the next turn posts the model's actual rumour", async ({ page }) => {
  const turns: Record<string, unknown>[] = [];
  await page.route("**/api/reply", async route => {
    turns.push(route.request().postDataJSON());
    const answers = [
      { tactic: "lie", claim: "Starting at TCS on Monday.", reply: "Wait until Rohan hears!",
        rumour: "Sam has an offer from TCS!", nextOpener: "What is your first project at TCS?" },
      { tactic: "joke", claim: null, reply: "Sweet! Does your manager know?",
        rumour: "Sam has started a bakery.", nextOpener: "Do you sell cakes?" },
      { tactic: "deflect", claim: null, reply: "I'll send you my entire reading list.",
        rumour: "Sam started working at TCS.", nextOpener: "Do you like TCS?" },
    ];
    await route.fulfill({ json: { ...live, answer: { ...live.answer, ...answers[turns.length - 1] } } });
  });
  await page.getByLabel("Your name").fill("Sam");
  await greet(page, false, false);
  const type = async (line: string) => {
    await replyBox(page).fill(line);
    await replyBox(page).press("Enter");
  };
  await type("Aunty actually TCS se call aaya tha, Monday se joining hai");
  await proceed(page);
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  await page.keyboard.up("ArrowRight");
  await expect(conversation(page)).toContainText("first project at TCS");
  await type("Uncle my biggest project right now is finishing this plate of gulab jamun");
  await expect(conversation(page)).toContainText("Sweet! Does your manager know?");
  await expect(page.getByRole("status")).toContainText("Joke: battery −5");
  await expect(lastWord(page)).toHaveCount(0);
  await type("Which book would you recommend?");
  await expect(lastWord(page).locator(".last-post p")).toHaveText("Sam started working at TCS.");
  await expect(lastWord(page)).not.toContainText("Coming clean");
  await expect(page.locator("meter")).toHaveAttribute("value", "90");
  expect(turns).toHaveLength(3);
  expect(turns[2]).toMatchObject({
    turn: 2, heard: true, claims: [{ id: "c1", topic: "job", claim: "Starting at TCS on Monday." }],
    rumours: ["Sam has an offer from TCS!"],
  });
});

test("a reaction repeats the original question and the sofa story reaches the next guest verbatim", async ({ page }) => {
  const rumour = "Sam is now the official sofa tester for every event venue.";
  const nextOpener = "Do the cushions pass inspection?";
  const reaction = "That sounds like a soft landing!";
  let calls = 0;
  await page.route("**/api/reply", async route => {
    const first = ++calls === 1;
    await route.fulfill({ json: { ...live, answer: {
      ...live.answer, claim: null, tactic: "joke", admitsTruth: false,
      reply: first ? reaction : "I hope they pay you by the cushion!", rumour, nextOpener,
    } } });
  });
  await page.getByLabel("Your name").fill("Sam");
  await greet(page, false, false);
  const question = await conversation(page).locator("h2").innerText();
  await replyBox(page).fill("I do my best work sitting down.");
  await replyBox(page).press("Enter");
  await expect(conversation(page).getByRole("status")).toContainText(reaction);
  await expect(conversation(page).locator("h2")).toHaveText(question);
  await expect(replyBox(page)).toBeEditable();
  await expect(replyBox(page)).toHaveValue("");
  await replyBox(page).fill("My real job is testing every sofa in this hall.");
  await replyBox(page).press("Enter");
  await expect(lastWord(page).locator("h2")).toHaveText("I hope they pay you by the cushion!");
  await expect(lastWord(page).locator(".last-post p")).toHaveText(rumour);
  await expect(page.getByRole("log")).toContainText(rumour);
  await proceed(page);
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  await page.keyboard.up("ArrowRight");
  await expect(speaker(page)).toHaveText("Pinky Didi");
  await expect(conversation(page).locator("h2")).toHaveText("Oho, Sam! I’ve already saved a few profiles. " + nextOpener);
  await expect(page.locator(".post[data-heard=true]")).toContainText(rumour);
  expect(calls).toBe(2);
});

test("a verified admission clears the Infosys lie without local keyword matching", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/reply", async route => {
    const turn = ++calls === 1 ? {
      tactic: "lie", claim: "Starts at Infosys on Monday", reply: "How quick!",
      rumour: "She will start at Infosys next Monday and get a promotion on her first day.",
      nextOpener: "Did you get promoted before lunch?",
    } : {
      tactic: "honest", admitsTruth: true, claim: "Nobody has hired me yet.", contradicts: "c1",
      reply: "Thank you for telling me.", rumour: "Sam beat the family fact checkers!", nextOpener: "How did you do that?",
    };
    await route.fulfill({ json: { ...live, answer: { ...live.answer, ...turn } } });
  });
  await page.getByLabel("Your name").fill("Sam");
  await greet(page, false, false);
  await replyBox(page).fill("Infosys called, I start next Monday!");
  await replyBox(page).press("Enter");
  await expect(lastWord(page).locator(".last-post p")).toHaveText(
    "Sam will start at Infosys next Monday and get a promotion on her first day.");
  await proceed(page);
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(6600);
  await page.keyboard.up("ArrowRight");
  await expect(conversation(page)).toContainText("Did you get promoted before lunch?");
  await replyBox(page).fill("Okay fine, there is no Infosys. Nobody has hired me yet.");
  await replyBox(page).press("Enter");
  await expect(lastWord(page).getByRole("status")).toHaveText("Honest: battery −15 · Coming clean");
  await expect(page.locator("meter")).toHaveAttribute("value", "85");
  expect(calls).toBe(2);
});
