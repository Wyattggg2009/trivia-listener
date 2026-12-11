import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
const port = 8766;
const origin = `http://127.0.0.1:${port}`;
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", "dist"], { stdio: "ignore" });
let browser;
const assertText = async (locator, pattern) => {
  await locator.waitFor({ state: "visible" });
  assert.match(await locator.innerText(), pattern);
};
try {
  for (let i = 0; i < 60; ++i) {
    if (await fetch(origin).then(r => r.ok).catch(() => false)) break;
    await new Promise(r => setTimeout(r, 120));
  }
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--use-fake-device-for-media-stream", "--mute-audio"],
  });
  for (const width of [320, 390, 768, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [], external = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (!r.url().startsWith(origin) && !r.url().startsWith("blob:")) external.push(r.url()); });
    await page.goto(origin);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No overflow at ${width}`);
    await page.locator("#settings summary").click();
    await page.locator("#speak-answers").uncheck();
    assert.equal(await page.locator("#online").isChecked(), false);
    await page.getByRole("button", { name: "Space", exact: true }).click();
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await assertText(page.locator("#answer"), /Jupiter/);
    await assertText(page.locator("#answer-kind"), /DIRECT MATCH/);
    await page.locator("#edit-question").click();
    assert.match(await page.locator("#typed-question").inputValue(), /biggest/);
    await page.locator("#typed-question").fill("zzzxxyy a wholly unrelated fake topic");
    await page.locator("#ask").click();
    await assertText(page.locator("#answer-kind"), /NO VERIFIED ANSWER/);
    await page.locator("#history summary").click();
    assert.equal(await page.locator("#history-list li").count(), 2);
    await page.locator("#clear-history").click();
    assert.equal(await page.locator("#history-list li").count(), 0);
    await page.locator("#practice-reveal").click();
    await assertText(page.locator("#practice-answer"), /Jupiter/);
    await page.locator("#practice-right").click();
    await assertText(page.locator("#practice-score"), /1 correct · 1 tried/);
    assert.equal(await page.locator("#practice-answer").isVisible(), false);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    if (process.env.TRIVIA_SCREENSHOTS && [390, 1366].includes(width)) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `/tmp/trivia-studio-${width}.png`, fullPage: true });
    }
    await page.close();
  }

  const context = await browser.newContext({ permissions: ["microphone"] });
  const mic = await context.newPage();
  await mic.addInitScript(() => {
    // Use a generated tone rather than relying on a physical microphone or speech service.
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      await context.resume();
      const output = context.createMediaStreamDestination();
      const tone = context.createOscillator();
      const gain = context.createGain();
      gain.gain.value = .03;
      tone.connect(gain).connect(output);
      tone.start();
      return output.stream;
    };
    const Original = MediaRecorder;
    window.clipStarts = 0;
    window.MediaRecorder = class extends Original {
      start(...args) { window.clipStarts++; super.start(...args); }
    };
    window.SpeechRecognition = class {
      start() { window.activeRecognizer = this; this.onstart?.(); }
      abort() { if (window.activeRecognizer === this) window.activeRecognizer = null; }
    };
    window.transcribe = (text) => {
      const result = [{ transcript: text, confidence: .95 }];
      result.isFinal = true;
      window.activeRecognizer?.onresult?.({ resultIndex: 0, results: [result] });
    };
  });
  const errors = [];
  mic.on("pageerror", e => { errors.push(e.message); console.error(e.message); });
  await mic.goto(origin);
  await mic.locator("#settings summary").click();
  await mic.locator("#speak-answers").uncheck();
  await mic.locator("#start").click();
  await mic.waitForFunction(() => !!window.activeRecognizer, {}, { timeout: 6500 }).catch(async err => { throw new Error(await mic.locator("#status-detail").innerText(), { cause: err }); });
  await mic.evaluate(() => { window.transcribe("what is the capital of"); window.transcribe("France"); });
  await assertText(mic.locator("#answer"), /Paris/);
  await mic.waitForFunction(() => !!window.activeRecognizer, {}, { timeout: 6500 }).catch(async err => { throw new Error(await mic.locator("#status-detail").innerText(), { cause: err }); });
  assert.equal(await mic.evaluate(() => window.clipStarts), 0);
  await mic.locator("#stop").click();
  assert.equal(await mic.evaluate(() => window.activeRecognizer), null);
  await mic.locator(".device summary").click();
  await mic.locator("#record-clips").check();
  await mic.locator("#start").click();
  await mic.waitForFunction(() => window.clipStarts === 1 && !!window.activeRecognizer);
  await mic.waitForTimeout(1100);
  await mic.locator("#stop").click();
  await mic.locator("#recordings summary").click();
  await mic.locator("#clips li").first().waitFor();
  assert.match(await mic.locator("#clips a").first().getAttribute("download"), /^trivia-clip-/);
  assert.deepEqual(errors, []);
  console.log("Studio passed responsive, typed, history, practice, simulated speech, and opt-in recording checks.");
} finally { await browser?.close(); server.kill(); }
