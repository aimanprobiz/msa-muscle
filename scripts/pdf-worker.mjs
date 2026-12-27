// Makes src/tools/pdf.worker.mjs from pdf.js, so that reading text gives every glyph with its own place.
// pdf.js joins glyphs into runs and turns them around itself, which scrambles joined Arabic letters
// (كثيرا becomes كثريا), and it ignores the exact text (ActualText) that Chrome and LibreOffice store.
import { readFileSync, writeFileSync } from "node:fs";

let code = readFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url), "utf8");

function swap(from, to) {
  if (code.split(from).length !== 2) throw new Error(`pdf.js has changed. This piece should occur exactly once:\n${from}`);
  code = code.replace(from, () => to);
}

swap(
  `      const glyphs = font.charsToGlyphs(chars);
      const scale = textState.fontMatrix[0] * textState.fontSize;
      for (let i = 0, ii = glyphs.length; i < ii; i++) {
        const glyph = glyphs[i];
        const {
          category
        } = glyph;
`,
  `      const glyphs = font.charsToGlyphs(chars);
      const scale = textState.fontMatrix[0] * textState.fontSize;
      if (!font.vertical) {
        glyphs.forEach((glyph, i) => {
          const from = getCurrentTextTransform();
          textState.translateTextMatrix(glyph.width * scale * textState.textHScale, 0);
          const to = getCurrentTextTransform();
          const spacing = baseCharSpacing + (i + 1 === glyphs.length ? extraSpacing : 0) + (glyph.isSpace ? textState.wordSpacing : 0);
          if (spacing) textState.translateTextMatrix(spacing * textState.textHScale, 0);
          const item = { str: glyph.unicode, dir: "ltr", width: to[4] - from[4], height: Math.hypot(from[2], from[3]), transform: from, fontName: textState.loadedName, hasEOL: false };
          const span = exactText.findLast((s) => s.text !== null);
          if (span) span.items.push(item);
          else textContent.items.push(item);
        });
        return;
      }
      for (let i = 0, ii = glyphs.length; i < ii; i++) {
        const glyph = glyphs[i];
        const {
          category
        } = glyph;
`,
);
swap(`    const showSpacedTextBuffer = [];\n    let xobjs = null;\n    const emptyXObjectCache = new LocalImageCache();\n    const emptyGStateCache = new LocalGStateCache();\n    const preprocessor`,
  `    const exactText = [];
    const showSpacedTextBuffer = [];\n    let xobjs = null;\n    const emptyXObjectCache = new LocalImageCache();\n    const emptyGStateCache = new LocalGStateCache();\n    const preprocessor`);
swap(
  `          case OPS.beginMarkedContent:
            flushTextContentItem();
            if (includeMarkedContent) {`,
  `          case OPS.beginMarkedContent:
            exactText.push({ text: null, items: [] });
            if (includeMarkedContent) {`,
);
swap(
  `          case OPS.beginMarkedContentProps:
            flushTextContentItem();
            if (includeMarkedContent) {`,
  `          case OPS.beginMarkedContentProps:
            {
              const exact = args[1] instanceof Dict ? args[1].get("ActualText") : null;
              exactText.push({ text: typeof exact === "string" ? stringToPDFString(exact) : null, items: [] });
            }
            if (includeMarkedContent) {`,
);
swap(
  `          case OPS.endMarkedContent:
            flushTextContentItem();
            if (includeMarkedContent) {`,
  `          case OPS.endMarkedContent:
            {
              const { text, items } = exactText.pop() ?? { text: null, items: [] };
              if (text && items.length) {
                const main = items.reduce((a, b) => (b.width > a.width ? b : a));
                const left = Math.min(...items.map((i) => i.transform[4]));
                const right = Math.max(...items.map((i) => i.transform[4] + i.width));
                const [a, b, c, d, , y] = main.transform;
                const whole = { ...main, str: text, width: right - left, transform: [a, b, c, d, left, y] };
                const outer = exactText.findLast((s) => s.text !== null);
                if (outer) outer.items.push(whole);
                else textContent.items.push(whole);
              }
            }
            if (includeMarkedContent) {`,
);
writeFileSync(new URL("../src/tools/pdf.worker.mjs", import.meta.url), code);
