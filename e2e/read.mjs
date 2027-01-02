// Reads a book like a printed one. Usage: npm run build, then: node e2e/read.mjs [book.json] [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { readFileSync } from "node:fs";
import { boxOf, onPage, start, still, tap, wordAt } from "./start.mjs";

const [book = "e2e/book.json", shots] = process.argv.slice(2);
const data = JSON.parse(readFileSync(book, "utf8"));
const numbers = (s) => [...s.matchAll(/\d+/g)].map((m) => Number(m[0]));

await start(4181, async ({ app, browser, check, name, options }) => {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  const label = () => page.locator(".pager [role=status] > span").innerText();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  await page.goto(app);
  await page.getByText("Paste a text").waitFor();
  await shot("shelf");
  await page.setInputFiles("input[accept*=json]", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("no") });
  check(`${name}: a wrong file is refused`, await page.getByRole("alert").innerText().then((t) => t.includes("prepared book")));
  let t = Date.now();
  await page.setInputFiles("input[accept*=json]", book);
  await page.locator(".title-page").waitFor();
  check(`${name}: the book opens at its title page`, (await page.locator(".flow h1").innerText()) === data.title, `${Date.now() - t} ms`);
  await page.locator(".pager .where", { hasText: "Title and contents" }).click();
  await page.getByRole("slider", { disabled: false }).waitFor({ timeout: 120000 });
  await page.keyboard.press("Escape");
  check(`${name}: its pages are counted`, true, `${Date.now() - t} ms`);
  await still(page);
  await shot("title");

  // chapters
  const mains = data.chapters.flatMap((c, i) => (c.sub ? [] : [i]));
  check(`${name}: the contents name every chapter`, (await page.locator(".flow .toc button").count()) === mains.length);
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  let words = await onPage(page);
  check(`${name}: a chapter opens at its first word`, words[0] === "0,0,0", words[0]);
  const first = numbers(await label());
  check(`${name}: the first chapter starts on page 1`, first[0] === 1, first.join());
  await shot("first");
  const [from, last] = [words[0], words[words.length - 1]];

  // pages
  const pages = [];
  for (let i = 0; i < 6; i++) {
    if (await page.getByRole("button", { name: "Next page" }).isDisabled()) break;
    await page.getByRole("button", { name: "Next page" }).click();
    await still(page);
    pages.push(await onPage(page));
  }
  const order = (w) => w.split(",").reduce((n, x) => n * 10000 + Number(x), 0);
  const all = [words, ...pages].flat().map(order);
  check(`${name}: page after page, no word is skipped or repeated`, pages.length > 1 && all.every((n, i) => !i || n > all[i - 1]) && order(pages[0][0]) > order(last), `${pages.length} pages, ${all.length} words`);
  const until = pages.flat().at(-1).split(",").map(Number);
  let expected = 0;
  data.chapters.forEach((c, i) => c.paras.forEach((p, j) => p.forEach((_, k) => { if (i < until[0] || (i === until[0] && (j < until[1] || (j === until[1] && k <= until[2])))) expected++; })));
  check(`${name}: the pages hold the whole text`, all.length === expected, `${all.length} of ${expected}`);
  await page.keyboard.press("PageUp");
  await still(page);
  check(`${name}: PageUp turns back`, (await onPage(page))[0] === pages.at(-2)[0]);
  if (name === "phone") {
    await page.evaluate(() => {
      const s = document.querySelector(".stage"), at = (type, x) => s.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", clientX: x, clientY: 400 }));
      at("pointerdown", 100); at("pointerup", 260);
    });
    await still(page);
    check(`${name}: a swipe to the right turns to the next page`, (await onPage(page))[0] === pages.at(-1)[0]);
    check(`${name}: a swipe puts the tools away, and the first time it says how to get them back`, !(await page.locator(".tools").isVisible()) && (await page.locator(".tip:not(.first)").innerText()).includes("top or bottom"));
    await shot("no-tools");
    for (const [where, y] of [["bottom", options.viewport.height - 20], ["top", 20]]) {
      await page.mouse.click(options.viewport.width / 2, y);
      await page.locator(".tools").waitFor();
      check(`${name}: a tap at the ${where} brings the tools back`, (await page.locator(".tip:not(.first)").innerText()) === "" && (await onPage(page))[0] === pages.at(-1)[0] && (await page.locator(".menu, .card").count()) === 0);
      if (where === "bottom") {
        await page.locator(".stage").click({ position: { x: options.viewport.width / 2, y: 3 } });
        await page.locator(".tools").waitFor({ state: "hidden" });
      }
    }
  }

  // the next main chapter, and back
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  await button("Contents").click();
  await shot("contents");
  await button("Next chapter").click();
  await still(page);
  words = await onPage(page);
  check(`${name}: Next chapter opens the next chapter`, mains.includes(Number(words[0].split(",")[0])) || !data.chapters[Number(words[0].split(",")[0]) - 1]?.paras.length, words[0]);
  await shot("next-chapter");

  // the slider
  await page.locator(".pager .where").click();
  const slider = page.getByRole("slider");
  const max = Number(await slider.getAttribute("max"));
  await slider.fill(String(Math.round(max * 0.8)));
  await slider.dispatchEvent("pointerup");
  await still(page);
  const slid = numbers(await label());
  check(`${name}: the slider goes far into the book`, slid[0] > first[0] && slid.at(-1) === first.at(-1), slid.join());
  await shot("slid");
  check(`${name}: the open page is one of the previews`, (await page.locator('.leaves [aria-current="page"]').count()) === (name === "phone" ? 1 : 2));
  await page.keyboard.press("Escape");

  // bookmarks
  const ribbon = (n) => page.getByRole("button", { name: n, exact: true });
  const kept = await onPage(page);
  await ribbon("Bookmark this page").click();
  await ribbon("Remove the bookmark").waitFor();
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  check(`${name}: another page has no bookmark`, await ribbon("Bookmark this page").isVisible());
  await ribbon("Bookmark this page").click();
  await button("Contents").click();
  await button("Bookmarks").click();
  await page.locator(".marks small").nth(1).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll(".marks small")].every((s) => s.textContent.startsWith("Page")));
  const listed = (await page.locator(".marks small").allInnerTexts()).map((x) => numbers(x)[0]);
  check(`${name}: the list names the pages in order`, listed[0] === 1 && listed[1] === slid[0], listed.join());
  await shot("bookmarks");
  await page.locator(".marks .open").nth(1).click();
  await still(page);
  check(`${name}: a bookmark opens its page`, (await onPage(page))[0] === kept[0] && await ribbon("Remove the bookmark").isVisible(), kept[0]);
  await page.locator(".pager .where").click();
  await page.locator(".leaves .icon").first().waitFor();
  check(`${name}: the preview shows the ribbon`, (await page.locator('.leaves [aria-current="page"] .icon').count()) === 1);
  await shot("previews");
  await page.keyboard.press("Escape");
  await button("Text").click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Larger text" }).click();
  await page.keyboard.press("Escape");
  await still(page);
  await button("Contents").click();
  await button("Bookmarks").click();
  await page.locator(".marks .open").nth(1).click();
  await still(page);
  check(`${name}: larger text keeps the bookmark on its words`, (await onPage(page)).includes(kept[0]) && await ribbon("Remove the bookmark").isVisible());
  await button("Text").click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Smaller text" }).click();
  await page.keyboard.press("Escape");
  await still(page);
  await ribbon("Remove the bookmark").click();
  await ribbon("Bookmark this page").waitFor();
  if (name === "phone") {
    const was = await onPage(page), box = await page.locator(".stage").boundingBox();
    const blank = () => page.mouse.click(box.x + box.width / 2, box.y + 3);
    await blank();
    await page.waitForTimeout(300);
    check(`${name}: a tap on the page hides the tools and moves nothing`, !(await page.locator(".tools").isVisible()) && (await onPage(page)).join() === was.join());
    await shot("quiet");
    await blank();
    await page.locator(".tools").waitFor();
  }

  // words
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  words = await onPage(page);
  const places = () => page.evaluate(() => [...document.querySelectorAll(".flow [data-word]")].map((w) => { const b = w.getBoundingClientRect(); return [b.x, b.y, b.width].map((n) => n.toFixed(2)).join(); }).join(" "));
  const marks = await wordAt(page, words[3]).innerText(), before = await places();
  await page.getByRole("switch").click();
  const without = await wordAt(page, words[3]).evaluate((w) => getComputedStyle(w, "::after").content);
  check(`${name}: no word moves without tashkil`, (await places()) === before);
  await shot("plain");
  check(`${name}: the switch removes the tashkil`, /[\u064b-\u0652]/.test(marks) && !/[\u064b-\u0652]/.test(without), `${marks} / ${without}`);
  await page.getByRole("switch").click();
  await still(page);
  for (const at of [words[4], words[words.length - 3]]) {
    await tap(page, at);
    await page.locator(".card").waitFor();
    await page.waitForTimeout(400);
    const [w, c] = [await boxOf(page, at), await page.locator(".card").boundingBox()];
    check(`${name}: the card doesn't cover the word`, w.y + w.height <= c.y + 2 || w.y >= c.y + c.height - 2 || w.x >= c.x + c.width - 1 || w.x + w.width <= c.x + 1, JSON.stringify([w, c].map((b) => [b.x, b.y, b.width, b.height].map(Math.round))));
    const over = await page.locator(".card").evaluate((e) => {
      const parts = [...e.querySelectorAll(".top, .gloss, .facts, .deeper")].map((x) => x.getBoundingClientRect());
      return parts.some((b, i) => i && b.top < parts[i - 1].bottom - 1);
    });
    check(`${name}: nothing in the card overlaps`, !over);
    await shot(`card-${at === words[4] ? "high" : "low"}`);
    await page.keyboard.press("Escape");
  }
  await tap(page, words[4]);
  await page.keyboard.press("ArrowLeft");
  check(`${name}: the arrow key moves to the next word`, (await page.locator('.flow [aria-pressed="true"]').getAttribute("data-word")) === String(Number(words[4].split(",")[2]) + 1));
  await page.keyboard.press("Escape");
  check(`${name}: Escape closes the card`, (await page.locator(".card").count()) === 0);
  const rich = words.find((at) => { const [c, p, w] = at.split(",").map(Number); return data.entries[data.chapters[c].paras[p][w][3]]?.steps?.length >= 4; });
  if (rich) {
    await tap(page, rich);
    check(`${name}: a card starts with the meaning and the root`, (await page.locator(".steps").count()) === 0 && (await page.locator(".card .gloss, .card .rooted").count()) === 2);
    await page.locator(".deeper").click();
    const end = page.locator(".steps li").last().locator(".ar").first();
    check(`${name}: the steps end at the word on the page`, (await end.innerText()).replaceAll("\u200d", "").trim() === (await wordAt(page, rich).innerText()).trim());
    check(`${name}: the root has a meaning`, (await page.locator(".rooted .means").innerText()).length > 2, await page.locator(".rooted .means").innerText());
    if (name === "computer") {
      // a long card in a low window: it fills the panel from the top, scrolls, and keeps its button in sight
      await page.setViewportSize({ width: 1280, height: 560 });
      await still(page);
      const at = await page.locator(".card").evaluate((e) => {
        const card = e.getBoundingClientRect(), save = e.querySelector(".save").getBoundingClientRect();
        e.scrollTop = 1e4;
        return { top: card.top - document.querySelector("header").getBoundingClientRect().bottom, bottom: innerHeight - card.bottom, save: innerHeight - save.bottom, scrolled: e.scrollTop };
      });
      check(`${name}: a long card scrolls and shows its save button`, Math.abs(at.top) < 2 && at.bottom >= 0 && at.save >= 0 && at.scrolled > 0, JSON.stringify(at));
      await page.setViewportSize(options.viewport);
      await still(page);
    }
    await page.keyboard.press("Escape");
  }
  check(`${name}: nothing scrolls sideways`, await wide());

  // English
  if (data.chapters[0].english) {
    const globes = page.locator(".globe"), english = page.locator(".english");
    await globes.first().click();
    const start = data.chapters[0].english[0][0][1];
    check(`${name}: the globe shows the page in English`, (await english.innerText()).includes(start.slice(0, 40)) && (await english.innerText()).includes(data.chapters[0].titleEn));
    await shot("english");
    await globes.first().click();
    check(`${name}: the globe closes it again`, (await english.count()) === 0);
    await globes.first().click();
    await english.waitFor();
    if (name === "computer") {
      const right = await english.innerText();
      await button("Left page").click();
      check(`${name}: the other page can be read in English too`, (await english.innerText()) !== right);
    }
    await shot("english-last");
    // turning the page stays in English, whichever way it is turned
    const box = await page.locator(".stage").boundingBox();
    const edge = (share) => page.mouse.click(box.x + box.width * share, box.y + box.height * 0.6);
    const swipe = (way) => page.locator(".english").evaluate((e, way) => {
      const at = (type, x) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", clientX: x, clientY: 400 }));
      at("pointerdown", 200);
      at("pointerup", 200 + way * 120);
    }, way);
    const next = page.getByRole("button", { name: "Next page" }), previous = page.getByRole("button", { name: "Previous page" });
    const origin = await label(), seen = [await english.innerText()];
    const ways = [["the button", () => next.click(), () => previous.click()], ["a key", () => page.keyboard.press("PageDown"), () => page.keyboard.press("PageUp")], ["a tap at the edge", () => edge(0.08), () => edge(0.92)], ["a swipe", () => swipe(1), () => swipe(-1)]];
    for (const [how, ahead, back] of ways) {
      await ahead();
      await still(page);
      const there = await english.innerText();
      const moved = (await label()) !== origin;
      if (name === "phone" && /tap|swipe/.test(how)) {
        check(`${name}: ${how} puts the tools away`, !(await page.locator(".tools").isVisible()));
        check(`${name}: ${how} doesn't give the tip again`, (await page.locator(".tip:not(.first)").innerText()) === "");
        await edge(0.5);
        await page.locator(".tools").waitFor();
      }
      await globes.first().click();
      const closed = (await english.count()) === 0;
      await globes.first().click();
      if (name === "computer") await button("Left page").click();
      check(`${name}: ${how} opens the next page in English`, moved && closed && there !== seen[0] && there === (await english.innerText()), there.slice(0, 60).replaceAll("\n", " / "));
      if (how === "the button") await shot("english-next");
      await back();
      await still(page);
      if (!(await page.locator(".tools").isVisible())) await edge(0.5);
      check(`${name}: ${how} goes back in English`, (await label()) === origin && (await english.innerText()) === seen[0]);
    }
    let turns = 0;
    for (; turns < 12 && (await next.isEnabled()); turns++) {
      await next.click();
      await still(page);
      if ((await english.count()) !== 1) break;
    }
    check(`${name}: English stays on into other chapters`, (await english.count()) === 1, `${turns} turns, ${await label()}`);
    await button("Contents").click();
    await page.keyboard.press("Escape");
    check(`${name}: closing the contents keeps the English`, (await english.count()) === 1);
    await button("Contents").click();
    await page.locator(".contents .toc button:not(.more)").first().click();
    await still(page);
    check(`${name}: a chapter from the contents opens in English`, (await english.innerText()).includes(start.slice(0, 40)) || name === "computer");
    await page.keyboard.press("Escape");
    check(`${name}: Escape goes back to the Arabic`, (await english.count()) === 0);
  }

  // the place is kept, through a change of size and without internet
  await page.getByRole("button", { name: "Next page" }).click();
  await still(page);
  const here = (await onPage(page))[0];
  await button("Text").click();
  await page.getByRole("button", { name: "Larger text" }).click();
  await still(page);
  check(`${name}: larger text keeps the place`, (await onPage(page)).includes(here), here);
  await page.getByRole("button", { name: "Smaller text" }).click();
  await page.keyboard.press("Escape");
  await still(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1000);
  await ctx.setOffline(true);
  await page.reload();
  t = Date.now();
  await page.locator(".flow [data-word]").first().waitFor();
  await still(page);
  check(`${name}: reopens offline at the same place`, (await onPage(page)).includes(here), `${here}, ${Date.now() - t - 900} ms`);
  await button("Contents").click();
  await button("Bookmarks").click();
  check(`${name}: the bookmark is still there`, (await page.locator(".marks > li").count()) === 1);
  await page.keyboard.press("Escape");
  await tap(page, here);
  check(`${name}: word cards work offline`, await page.locator(".card").isVisible());
  check(`${name}: the Arabic font loads offline`, await page.evaluate(() => document.fonts.check('30px "Scheherazade New"', "ق")));
  await page.keyboard.press("Escape");
  await button("Home").click();
  await page.getByText(/^Page \d+ of \d+$/).waitFor();
  check(`${name}: the home screen shows the page`, true, await page.getByText(/^Page \d+ of \d+$/).innerText());
  await shot("home");
  check(`${name}: no errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();

  // somebody new, without a book, and by then without internet
  const fresh = await browser.newContext(options);
  const guest = await fresh.newPage();
  await guest.goto(app);
  await guest.getByRole("button", { name: "Try this story" }).waitFor();
  await guest.evaluate(() => navigator.serviceWorker.ready);
  await guest.waitForTimeout(1000);
  if (shots) await guest.screenshot({ path: `${shots}/${name}-welcome.png` });
  await fresh.setOffline(true);
  await guest.getByRole("button", { name: "Try this story" }).click();
  await guest.locator(".title-page").waitFor();
  await guest.getByRole("button", { name: "Contents", exact: true }).click();
  await guest.locator(".contents .toc button:not(.more)").first().click();
  const hint = guest.locator(".tip.first");
  if (name === "phone") {
    await hint.waitFor();
    await guest.waitForTimeout(1300);
    const [h, p, t] = await Promise.all([hint, guest.locator(".stage"), guest.locator(".tools")].map((x) => x.boundingBox()));
    check(`${name}: a new reader is told to tap a word, without covering the text or the tools`, h.y >= p.y + p.height && h.y + h.height <= t.y, `${Math.round(p.y + p.height)} ${Math.round(h.y)} ${Math.round(h.y + h.height)} ${Math.round(t.y)}`);
    if (shots) await guest.screenshot({ path: `${shots}/${name}-hint.png` });
  } else check(`${name}: the panel beside the book says it instead`, (await hint.count()) === 0);
  await guest.locator('.flow [data-chapter="0"] [data-word="0"]').first().click();
  check(`${name}: the story on the welcome screen opens, and its words have meanings`, (await guest.locator(".card .gloss").innerText()) === "he went", await guest.locator(".card .gloss").innerText());
  if (shots) await still(guest).then(() => guest.screenshot({ path: `${shots}/${name}-story.png` }));
  await guest.keyboard.press("Escape");
  await guest.waitForTimeout(300);
  check(`${name}: after the first word it isn't said again`, (await hint.count()) === 0);
  if (name === "phone") {
    // a real finger, which the browser may take for scrolling
    const cdp = await fresh.newCDPSession(guest);
    const finger = async (dx, dy) => {
      const at = (i) => [{ x: 195 + dx * (i / 10 - 0.5), y: 420 + dy * (i / 10 - 0.5) }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (let i = 1; i <= 10; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
        await guest.waitForTimeout(12);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await still(guest);
    };
    const where = () => guest.locator(".pager [role=status] > span").innerText(), text = () => guest.locator(".english").innerText();
    await guest.keyboard.press("Escape");
    await guest.getByRole("button", { name: "English", exact: true }).click();
    await guest.locator(".english").waitFor();
    const from = [await where(), await text()];
    await finger(160, 0);
    const to = [await where(), await text()];
    check(`${name}: a finger swipes to the next page in English`, to[0] !== from[0] && to[1] !== from[1], `${from[0]}, ${to[0]}`);
    await finger(-160, 10);
    check(`${name}: a finger swipes back in English`, (await where()) === from[0] && (await text()) === from[1]);
    await guest.locator(".english").evaluate((e) => e.append(Object.assign(document.createElement("div"), { style: "height:2000px" })));
    await finger(0, -200);
    check(`${name}: a long English page still scrolls`, (await guest.locator(".english").evaluate((e) => e.scrollTop)) > 50 && (await where()) === from[0]);
  }
  await fresh.close();
});
