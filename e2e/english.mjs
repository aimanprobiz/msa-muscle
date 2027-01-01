// Adds the English of a book as a small file. Usage: npm run build, then: node e2e/english.mjs [book.json english.json] [folder for screenshots]
// With APP=https://... it tests that address instead of the local build.
import { readFileSync } from "node:fs";
import { onPage, start, still } from "./start.mjs";

const [bookPath, englishPath, shots] = process.argv.slice(2);
const book = JSON.parse(readFileSync(bookPath ?? "e2e/book.json", "utf8"));
const file = englishPath ? JSON.parse(readFileSync(englishPath, "utf8")) : {
  format: "msa-muscle-english", version: 1, book: book.id, title: book.title,
  chapters: Object.fromEntries([0, 1].map((i) => [i, { title: `Heading ${i}`, words: book.chapters[i].paras.map((p) => p.length), english: book.chapters[i].paras.map((_, p) => [[0, `English ${i}.${p}.`]]) }])),
};
for (const c of book.chapters) { delete c.titleEn; delete c.english; }
const upload = (data) => ({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
const last = Math.max(...Object.keys(file.chapters).map(Number));

await start(4185, async ({ app, browser, check, name, options }) => {
  const page = await (await browser.newContext(options)).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  const add = (data) => page.setInputFiles("input[accept*=json]", upload(data));
  const alert = () => page.getByRole("alert").innerText();
  const opened = () => page.waitForFunction(() => { const t = document.querySelector(".pager .where")?.textContent; return t && t !== "Counting the pages…"; }, undefined, { timeout: 120000 });

  await page.goto(app);
  await page.getByText("Paste a text").waitFor();
  await add(file);
  check(`${name}: the English without its book is refused`, (await alert()).includes("Add the book file first"));
  await add(book);
  await opened();
  check(`${name}: a book without English has no globe`, (await page.locator(".globe").count()) === 0);
  await button("Contents").click();
  await page.locator(".contents .toc button:not(.more)").first().click();
  await still(page);
  await page.getByRole("button", { name: "Next page" }).click();
  await still(page);
  const before = await onPage(page);

  await button("Home").click();
  const wrong = structuredClone(file);
  wrong.chapters[0].words[0]++;
  await add(wrong);
  check(`${name}: English for another text is refused`, (await alert()).includes("another version"));
  await add(file);
  await opened();
  await still(page);
  check(`${name}: the place stays`, (await onPage(page))[0] === before[0], before[0]);

  // the last translated heading
  const place = `[data-chapter="${last}"]`;
  await button("Contents").click();
  const main = book.chapters.slice(0, last + 1).filter((c) => !c.sub).length - 1;
  await page.locator(".contents .toc button:not(.more)").nth(main).click();
  await still(page);
  for (let i = 0; i < 60 && !(await onPage(page)).some((w) => w.startsWith(`${last},`)); i++) { await page.getByRole("button", { name: "Next page" }).click(); await still(page); }
  check(`${name}: the last translated heading is there`, (await page.locator(place).count()) > 0);
  await page.locator(".globe").first().click();
  const text = await page.locator(".english").innerText();
  check(`${name}: its English shows`, text.includes("Translated by Claude") || text.includes("isn't in English yet"), text.slice(0, 80).replaceAll("\n", " / "));
  if (shots) await page.screenshot({ path: `${shots}/${name}-last-heading.png` });
  check(`${name}: no errors`, !errors.length, errors.join("; "));
});
