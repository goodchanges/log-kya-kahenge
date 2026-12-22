import { expect, test } from "@playwright/test";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
});
test.afterEach(() => { expect(errors).toEqual([]); });

test("switching tabs keeps the draft and refreshing starts a playable new game", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/", { waitUntil: "networkidle" });
  const enter = page.getByRole("button", { name: "Enter the wedding" });
  const reply = page.getByRole("textbox", { name: "Your reply" });
  await enter.click();
  await reply.fill("Let me think about that.");
  const other = await context.newPage();
  await other.bringToFront();
  await page.bringToFront();
  await other.close();
  await expect(reply).toHaveValue("Let me think about that.");
  await page.getByRole("button", { name: /Open Sharma Parivar/ }).click();
  await expect(page.getByRole("dialog")).toContainText("All quiet");
  await page.getByRole("button", { name: "Close Family Group" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const sound = page.getByRole("button", { name: "Sound" });
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await page.reload({ waitUntil: "networkidle" });
  await enter.click();
  await expect(reply).toBeEditable({ timeout: 10_000 });
  await expect(reply).toHaveValue("");
  await expect(page.locator("meter")).toHaveAttribute("value", "100");
});

test("the local production server with no keys offers backup mode through a full win", async ({ page, baseURL }) => {
  // This test exercises the actual no-key route from playwright.config.ts, never a deployment.
  expect(baseURL).toBe("http://127.0.0.1:3117");
  const server = test.info().config.webServer;
  expect(server?.url).toBe(baseURL);
  expect(server?.reuseExistingServer).toBe(false);
  for (const key of ["GROQ_API_KEY", "OPENROUTER_API_KEY"]) {
    expect(/^\s+$/.test(server?.env?.[key] ?? "")).toBe(true);
  }
  await page.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));
  await page.getByRole("button", { name: "Enter the wedding" }).click();
  await page.clock.runFor(3000);
  for (let i = 0; i < 5; i++) {
    const final = await page.locator(".speaker span").innerText() === "Bua ji";
    const draft = "My answer stays here.";
    await page.getByRole("textbox", { name: "Your reply" }).fill(draft);
    const pending = page.waitForResponse(baseURL + "/api/reply");
    await page.getByRole("button", { name: "Send reply" }).click();
    const response = await pending;
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toEqual({ mode: "scripted" });
    await expect(page.getByRole("region", { name: "Conversation" }).getByRole("alert")).toContainText("Backup mode");
    await expect(page.locator(".unsent")).toContainText(draft);
    const choices = page.locator(".choices button");
    await expect(choices).toHaveCount(4);
    if (i === 0) await choices.filter({ hasText: "Full-time at the buffet" }).click();
    await choices.filter({ hasText: /Three rejections|It’s 7.1|single and not|still deciding|plans private/ }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    if (i === 0) await page.clock.fastForward(105_000);
    await page.keyboard.down("ArrowRight");
    await page.clock.runFor(6600);
    await page.keyboard.up("ArrowRight");
    if (final) break;
  }
  await page.clock.runFor(3100);
  await expect(page.getByRole("heading", { name: /made it to the paneer/ })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toContainText("Full-time at the buffet");
  await expect(page.locator("tbody tr").first()).toContainText("Three rejections");
});
