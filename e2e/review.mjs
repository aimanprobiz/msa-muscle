// Saves words from a book, reviews them and restores a backup. Usage: npm run build, then: node e2e/review.mjs [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { onPage, start, still, tap, wordAt } from "./start.mjs";

const [shots] = process.argv.slice(2);

await start(4184, async ({ app, browser, check, name, options }) => {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && errors.push(m.text()));
  const shot = async (n) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}-${n}.png` });
    check(`${name}: ${n} fits the screen`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const tab = (n) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: n }).click();
  const button = (n) => page.getByRole("button", { name: n, exact: true });

  await page.goto(app);
  await page.getByText("Add a book file").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await shot("welcome");
  await tab("Review");
  check(`${name}: review explains itself when empty`, await page.getByText("You haven't saved any words yet").waitFor().then(() => true));
  await shot("review-empty");
  await tab("Home");

  await page.setInputFiles("input[accept*=json]", "e2e/book.json");
  await page.locator(".title-page").waitFor();
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  const words = (await onPage(page)).filter((w) => w.startsWith("0,1,"));
  const word = (i) => wordAt(page, words[i]);
  await tap(page, words[1]);
  await shot("card-unsaved");
  await page.keyboard.press("Escape");
  await tabFromBook();
  await page.getByText("Words you save while reading").waitFor();
  check(`${name}: opening a card saves nothing`, (await page.locator(".words > li").count()) === 0);
  await page.goBack();
  await page.goBack();
  await word(1).waitFor();
  await still(page);
  check(`${name}: the back button returns to the book`, true);
  for (const i of [2, 5, 8]) {
    await tap(page, words[i]);
    await button("Save").click();
    await button("Saved").waitFor();
  }
  await shot("card-saved");
  const kept = () => word(8).evaluate((w) => w.classList.contains("kept"));
  check(`${name}: a saved word is highlighted in the book`, (await kept()) && !(await word(1).evaluate((w) => w.classList.contains("kept"))));
  await button("Saved").click(); // changed my mind
  await button("Save").waitFor();
  check(`${name}: a word that is no longer saved loses its highlight`, !(await kept()));
  await button("Save").click();
  await button("Saved").waitFor();
  await page.keyboard.press("Escape");
  await tabFromBook();
  await page.locator(".words > li").nth(2).waitFor();
  check(`${name}: three words are listed`, (await page.locator(".words > li").count()) === 3);
  await shot("words");
  await page.locator(".words .open").first().click();
  await page.waitForTimeout(200);
  await shot("words-open");
  const rows = page.locator(".words > li"), count = (n) => page.waitForFunction((n) => document.querySelectorAll(".words > li").length === n, n, { timeout: 5000 }).then(() => true, () => false);
  await rows.first().getByRole("button", { name: /^Delete/ }).click();
  check(`${name}: the bin deletes a word`, await count(2));
  await shot("words-deleted");
  await page.reload();
  check(`${name}: a deleted word stays deleted`, await rows.first().waitFor().then(() => count(2)));
  await rows.first().locator(".open").click();
  await rows.first().getByRole("button", { name: /^Delete/ }).click();
  await count(1);
  await button("Undo").click();
  check(`${name}: undo brings the word back`, await count(2));
  // several at once
  await button("Select").click();
  await page.getByRole("checkbox").first().check();
  await shot("words-select");
  await button("Select all").click();
  await button("Delete 2 words").click();
  check(`${name}: several words are deleted at once`, await page.getByText("No words yet.").waitFor().then(() => true));
  await button("Undo").click();
  check(`${name}: undo brings them all back`, await count(2));
  await tab("Home");
  await button("Continue reading").click();
  await word(8).waitFor();
  await still(page);
  await tap(page, words[8]);
  await button("Save").click();
  await button("Saved").waitFor();
  await page.keyboard.press("Escape");
  await tabFromBook();
  check(`${name}: a deleted word can be saved again`, await count(3));

  await tab("Review");
  await shot("review-start");
  await button("Start").click();
  const face = page.locator(".face");
  await page.locator(".review").waitFor();
  const first = await face.innerText();
  await shot("review-front");
  await page.keyboard.press("Space");
  await page.locator(".answer .gloss").waitFor();
  await shot("review-answer");
  await page.getByRole("button", { name: /^Forgot/ }).click();
  await button("Show answer").waitFor();
  const answer = async (n) => {
    await button("Show answer").click();
    await page.getByRole("button", { name: n }).click();
    await page.locator(".answer").waitFor({ state: "detached" });
  };
  check(`${name}: the next word comes`, (await face.innerText()) !== first);
  await answer(/^Knew it/);
  await answer(/^Hard/);
  check(`${name}: the forgotten word returns`, (await face.innerText()) === first);
  await answer(/^Knew it/);
  await page.getByText("Done for today").waitFor();
  check(`${name}: the end says when the next word comes`, await page.getByText("comes back tomorrow").isVisible());
  await shot("review-done");

  await tab("Settings");
  await shot("settings");
  const look = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = "rgb(15, 29, 24)", light = "rgb(246, 247, 245)";
  check(`${name}: the app opens dark unless told otherwise`, (await look()) === dark, await look());
  for (const [pick, want] of [["Light", light], ["Automatic", name === "phone" ? light : dark], ["Dark", dark]]) {
    await page.getByRole("radio", { name: pick, exact: true }).click();
    await page.waitForTimeout(400);
    await page.reload();
    await page.getByText("Appearance").waitFor();
    await page.waitForTimeout(400);
    check(`${name}: ${pick} is remembered`, (await look()) === want, await look());
  }
  const [file] = await Promise.all([page.waitForEvent("download"), button("Save a backup").click()]);
  const path = await file.path();
  const other = await browser.newContext(options);
  const page2 = await other.newPage();
  await page2.goto(`${app}#/settings`);
  await page2.getByText("Restore a backup").waitFor();
  await page2.setInputFiles("input[type=file]", path);
  await page2.getByText("1 book and 3 words restored").waitFor();
  if (shots) await page2.screenshot({ path: `${shots}/${name}-restored.png` });
  await page2.setInputFiles("input[type=file]", path);
  await page2.getByText("already here").waitFor();
  check(`${name}: the same backup twice changes nothing`, true);
  await page2.getByRole("link", { name: "Words" }).click();
  await page2.locator(".words > li").first().waitFor();
  check(`${name}: a backup brings the words to another device`, (await page2.locator(".words > li").count()) === 3);
  await page2.getByRole("link", { name: "Home" }).click();
  await page2.getByText(/^Page \d+ of \d+/).waitFor();
  await page2.getByRole("button", { name: "Continue reading" }).click();
  await wordAt(page2, "0,0,1").waitFor({ state: "attached" });
  check(`${name}: a backup brings the book and your place in it`, true);

  // files that can't be read say so, and the app goes on
  await page2.goto(app);
  await page2.getByRole("button", { name: "Add a book", exact: true }).click();
  for (const [chapters, why] of [[[], "has no chapters"], [[{ title: "x", paras: [null] }], "is damaged"]]) {
    const book = { format: "msa-muscle-book", version: 1, id: "bad", title: "x", entries: [], chapters };
    await page2.setInputFiles("input[accept*=json]", { name: "bad.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(book)) });
    await page2.getByRole("alert").getByText(why).waitFor();
    check(`${name}: a book that ${why} is refused`, (await page2.getByRole("button", { name: /^Options for/ }).count()) === 1);
    await page2.getByRole("button", { name: "Add a book", exact: true }).click();
  }
  await other.close();

  // three days later, inside the sentence, without internet
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.clock.install({ time: Date.now() + 3 * 86_400_000 });
  await page.reload();
  await tab("Review");
  await page.getByText("words ready to review").waitFor();
  await page.getByLabel("In its sentence").check();
  await button("Start").click();
  await page.locator(".face mark").waitFor();
  await shot("review-sentence");
  await button("Show answer").click();
  await shot("review-sentence-answer");
  check(`${name}: review works offline after three days`, await page.locator(".answer .gloss").isVisible());
  await page.getByRole("button", { name: "Stop" }).click();
  await tab("Home");
  await button("Continue reading").click();
  await word(1).waitFor();
  check(`${name}: the book opens offline at the same page`, true);
  check(`${name}: no errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();

  async function tabFromBook() {
    await button("Home").click();
    await tab("Words");
  }
});
