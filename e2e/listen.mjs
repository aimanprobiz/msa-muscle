// Listens to words and sentences, with a voice that only writes down what it is given. Usage: npm run build, then: node e2e/listen.mjs [folder for screenshots]
import { start as run, still, wordAt } from "./start.mjs";

const shots = process.argv[2];

await run(4188, async ({ app, browser, check, name, options }) => {
  const errors = [];
  const open = async (voices) => {
    const ctx = await browser.newContext(options);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((voices) => {
      window.said = [];
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const fake = { speaking: false, getVoices: () => voices, cancel: () => window.said.push("stop"), speak: (u) => { window.said.push(`${u.lang}: ${u.text}`); window.last = u; } };
      Object.defineProperty(window, "speechSynthesis", { value: fake });
    }, voices);
    await page.goto(app);
    await page.setInputFiles("input[accept*=json]", "e2e/book.json");
    await page.locator(".title-page").waitFor();
    await page.getByRole("button", { name: "Contents" }).click();
    await page.locator(".contents .toc button:not(.more)").first().click();
    await wordAt(page, "0,0,1").waitFor();
    await still(page);
    await wordAt(page, "0,0,1").click();
    await page.locator(".card .listen").waitFor();
    return { ctx, page, button: (n) => page.locator(".card .listen").getByRole("button", { name: `Listen to the ${n.toLowerCase()}` }), said: () => page.evaluate(() => window.said.filter((s) => s !== "stop")) };
  };

  const a = await open([{ lang: "en-US", name: "English", localService: true }, { lang: "ar-SA", name: "Majed", localService: true }]);
  const word = await wordAt(a.page, "0,0,1").innerText();
  await a.button("Word").click();
  check(`${name}: the word is read by the Arabic voice`, (await a.said()).at(-1) === `ar-SA: ${word}`, (await a.said()).at(-1));
  if (shots) await a.page.screenshot({ path: `${shots}/${name}-listen.png` });
  check(`${name}: the button shows that it reads`, (await a.button("Word").getAttribute("aria-pressed")) === "true");
  await a.page.evaluate(() => window.last.onend());
  await a.page.waitForFunction(() => document.querySelector(".listen button").getAttribute("aria-pressed") === "false");
  await a.button("Sentence").click();
  const sentence = (await a.said()).at(-1);
  check(`${name}: the sentence is read`, sentence.includes(word) && sentence.split(" ").length > 3, sentence);
  await a.button("Sentence").click();
  check(`${name}: a second tap stops it`, (await a.button("Sentence").getAttribute("aria-pressed")) === "false" && (await a.page.evaluate(() => window.said.at(-1))) === "stop");
  await a.button("Sentence").click();
  await a.page.keyboard.press("Escape");
  await a.page.locator(".card").waitFor({ state: "detached" });
  check(`${name}: closing the card stops it`, (await a.page.evaluate(() => window.said.at(-1))) === "stop");
  await a.ctx.close();

  const b = await open([{ lang: "en-US", name: "English", localService: true }]);
  await b.button("Word").click();
  await b.page.getByRole("alert").getByText("no Arabic voice").waitFor();
  check(`${name}: a device without an Arabic voice says so`, (await b.said()).length === 0);
  await b.ctx.close();
  check(`${name}: no errors`, errors.length === 0, errors.join(" | "));
});
