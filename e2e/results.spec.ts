import { expect, test, type Page } from "@playwright/test";

async function move(page: Page, ms = 6600) {
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(ms);
  await page.keyboard.up("ArrowRight");
}

test("fixed replies survive a full win, copy, replay and four-lie loss", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  const honest = {
    job: "I’m still looking for work after three rejections.",
    marriage: "I’m single and happy with that.",
    marks: "I got 7.1, and I worked hard for it.",
    masters: "I haven't settled on grad school yet.",
  };
  const lies = ["Monday is my first day at Infosys.", "I get my own office on Tuesday.",
    "The whole floor reports to me on Wednesday.", "I get the keys to the building on Thursday."];
  let lying = false;
  const said: string[] = [], heard: string[] = [];
  await page.route("**/api/reply", route => {
    const { text } = route.request().postDataJSON();
    said.push(text);
    const rumour = lying ? ["Sam got a corner office!", "Sam bought the office!",
      "Sam bought all the offices!", "Sam bought the entire business park!"][said.length - 1] :
      "Sam has a fan club at table " + said.length + "!";
    heard.push(rumour);
    return route.fulfill({ json: { mode: "ai", model: "fixed", answer: {
      reply: "I will tell exactly one person!", tactic: lying ? "lie" : "honest", claim: text,
      contradicts: null, admitsTruth: !lying, mood: lying ? "shocked" : "pleased",
      rumour, nextOpener: "What about that corner office?",
    } } });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  const enter = async () => {
    await page.getByLabel("Your name").fill("Sam");
    await page.getByRole("button", { name: "Enter the wedding" }).click();
    const sound = page.getByRole("button", { name: "Sound" });
    await expect(sound).toHaveAttribute("aria-pressed", "false");
    if (!lying) {
      await sound.click();
      await expect(sound).toHaveAttribute("aria-pressed", "true");
    }
    await page.clock.runFor(3000);
  };
  const send = async (text: string) => {
    await page.getByLabel("Your reply").fill(text);
    await page.getByLabel("Your reply").press("Enter");
    await expect(page.locator(".last-post p")).toBeVisible();
    await expect(page.locator(".last-post p")).toHaveText(heard.at(-1)!);
    if (lying) {
      const count = said.length;
      const cost = page.locator(".closing-cost");
      await expect(cost).toHaveText(`Lie. ${count} open ${count === 1 ? "lie" : "lies"}: −${count * 25} at Bua ji.`);
      await expect(cost).toBeInViewport({ ratio: 1 });
      const guide = page.locator(".lie-guidance");
      if (count === 1) {
        await expect(guide).toContainText("Your truth card says: Still job hunting after 3 rejections");
        await expect(guide).toContainText("Tell the truth later to clear it.");
        await expect(guide).toBeInViewport({ ratio: 1 });
      } else await expect(guide).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.getByRole("button", { name: "Continue" }).click();
  };
  const verify = async () => {
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(said.length);
    for (const [i, line] of said.entries()) {
      await expect(rows.nth(i).locator("td").first()).toContainText(line);
      await expect(rows.nth(i).locator("td").last()).toHaveText(heard[i]);
    }
    await expect(page.getByRole("columnheader")).toHaveText(["What you said", "What the family heard"]);
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
  };

  await page.setViewportSize({ width: 1440, height: 900 });
  await enter();
  for (let i = 0; i < 5; i++) {
    const speaker = await page.locator(".speaker span").innerText();
    const final = speaker === "Bua ji";
    const topic = speaker === "Sharma Aunty" ? "job" : speaker === "Pinky Didi" ? "marriage" :
      speaker === "Verma Uncle" ? "marks" : "masters";
    await send(final ? "I'd like to keep that private." : honest[topic]);
    if (!i) await page.clock.fastForward(105000);
    await move(page, final ? 1200 : 6600);
    if (final) break;
  }
  await expect(page.locator(".dadi-moment h1")).toHaveText("Have you eaten, beta?");
  await expect(page.locator(".thali")).toBeVisible();
  await page.clock.runFor(3200);
  await expect(page.getByRole("heading", { name: /made it to the paneer/ })).toBeVisible();
  await expect(page.locator(".final-stats")).toContainText("Lies told 0");
  await expect(page.locator(".award")).toBeVisible();
  await verify();
  await page.getByRole("button", { name: "Copy my family gossip" }).click();
  await expect(page.getByText("Copied!")).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  for (const line of [...said, ...heard]) expect(clip).toContain(line);

  await page.getByRole("button", { name: "Play again" }).click();
  lying = true;
  said.length = heard.length = 0;
  await page.setViewportSize({ width: 375, height: 812 });
  await enter();
  for (const [i, line] of lies.entries()) {
    await send(line);
    if (i < 3) await page.clock.fastForward(15000);
  }
  await page.getByRole("button", { name: /Open Sharma Parivar/ }).click();
  const chat = page.getByRole("dialog");
  await expect(chat.getByRole("heading")).toHaveText("Sharma Parivar (47 members)");
  await expect(chat.locator("blockquote")).toHaveCount(3);
  for (let i = 1; i < 4; i++) await expect(chat.locator("blockquote").nth(i-1)).toContainText(heard[i-1]);
  const time = await page.locator(".time").innerText();
  await page.clock.fastForward(90000);
  await expect(page.locator(".time")).toHaveText(time);
  await page.keyboard.press("Escape");
  await page.clock.fastForward(30000);
  await move(page);
  await expect(page.getByRole("heading", { name: /stomach ache/ })).toBeVisible();
  await expect(page.locator(".final-stats")).toContainText("Battery left 0");
  await expect(page.locator(".final-stats")).toContainText("Lies told 4");
  await expect(page.locator(".tip")).toContainText("4 open lies");
  await page.locator("summary").click();
  await expect(page.locator(".charges > div")).toHaveCount(4);
  await expect(page.locator(".charges")).toBeVisible();
  await verify();
  expect(said).toEqual(lies);
  expect(errors).toEqual([]);
});
