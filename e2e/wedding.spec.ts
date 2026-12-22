import { expect, test, type Page } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(async ({ page }) => {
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
const speaker = (page: Page) => page.locator(".speaker span");
const honest = /Three rejections|It’s 7.1|single and not|still deciding|plans private/;

async function greet(page: Page, touch = false) {
  const enter = page.getByRole("button", { name: "Enter the wedding" });
  if (touch) await enter.tap();
  else await enter.press("Enter");
  await page.clock.runFor(3000);
  await expect(speaker(page)).toHaveText("Sharma Aunty");
  await expect(page.locator(".food-time")).toHaveText("Food opens 9:15 PM");
  await expect(choices(page)).toHaveCount(4);
  await expect(conversation(page)).not.toContainText(/joke|deflect|honest|lie\b/i);
  await expect(page.locator("meter")).toHaveAttribute("value", "100");
}

async function keyChoice(page: Page, line: RegExp) {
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
}

async function win(page: Page, touch = false) {
  for (let i = 0; i < 5; i++) {
    const final = await speaker(page).innerText() === "Bua ji";
    if (final) await expect(page.getByRole("button", { name: /Fake call/ })).toBeDisabled();
    if (touch) await choices(page).filter({ hasText: honest }).tap();
    else await keyChoice(page, honest);
    await expect(page.getByRole("status")).toContainText("Honest: battery");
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
  await expect(page.getByRole("heading", { name: /made it to the paneer/ })).toBeVisible();
  await expect(page.getByText(/have you eaten/)).toBeVisible();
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
    await greet(page, true);
    await expect(choices(page).last()).toBeInViewport();
    await page.getByRole("button", { name: /Truth card/ }).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Close truth card" }).tap();
    await win(page, true);
    await page.getByRole("button", { name: "Play again" }).tap();
    await expect(page.getByText("Enter the wedding")).toBeVisible();
  });
});

test("the truth card freezes the clock, a moving player and patrolling relatives", async ({ page }) => {
  await greet(page);
  await keyChoice(page, honest);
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
      if (await conversation(page).count()) await keyChoice(page, honest);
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
  await expect(page.getByRole("log")).toContainText("got the job in Bangalore");
  await walkRight(page);
  await expect(speaker(page)).toHaveText("Pinky Didi");
  await expect(conversation(page)).toContainText("buying a flat in Bangalore");
  await expect(page.locator(".post")).toHaveCount(1);
});
