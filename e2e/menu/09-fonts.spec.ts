import { expect, test } from './support/menu-test';

// Fonts: the self-hosted variable Fraunces and Inter load in both engines, and the weights the design uses resolve
// to the variable axes (the same text gets wider with the weight). Note: Playwright's WebKit on Windows lays the text
// out with the variable axes but paints every glyph with the font's default instance (Fraunces looks black, Inter
// regular), even in a bare page with the font file; real Safari (CoreText) paints the axes. A real iPhone check is
// still owed for the visual weight.

const SAMPLE_TEXT = 'Churrasco con chimichurri';
const SAMPLE_SIZE_PX = 40;
const EXPECTED_WEIGHTS = { Fraunces: [400, 500, 600], Inter: [400, 500, 600] } as const;
type FontFamily = keyof typeof EXPECTED_WEIGHTS;

test.describe('fonts', () => {
  test('Fraunces 400–600 and Inter 400–600 are loaded and their weights resolve', async ({ page, menus, menuUrl, skipSplash }) => {
    await skipSplash(page, menus.carta);
    await page.goto(menuUrl(menus.carta));

    const families = Object.keys(EXPECTED_WEIGHTS) as FontFamily[];
    const loadedFaces = await page.evaluate(async (expected) => {
      await Promise.all(
        Object.entries(expected).flatMap(([family, weights]) => weights.map((weight) => document.fonts.load(`${weight} 16px "${family}"`))),
      );
      await document.fonts.ready;
      return Array.from(document.fonts)
        .filter((face) => face.status === 'loaded')
        .map((face) => ({ family: face.family.replace(/"/g, ''), weight: face.weight, style: face.style }));
    }, EXPECTED_WEIGHTS);
    for (const family of families) {
      // One variable face covers the whole weight range
      expect(loadedFaces).toContainEqual({ family, weight: '100 900', style: 'normal' });
    }

    const widthsByFamily = await page.evaluate(
      ({ expected, text, sizePx }) =>
        Object.fromEntries(
          Object.entries(expected).map(([family, weights]) => [
            family,
            weights.map((weight) => {
              const probe = document.createElement('span');
              probe.textContent = text;
              probe.style.cssText = `position:absolute;white-space:nowrap;font:${weight} ${sizePx}px "${family}", monospace`;
              document.body.append(probe);
              const width = probe.getBoundingClientRect().width;
              probe.remove();
              return width;
            }),
          ]),
        ),
      { expected: EXPECTED_WEIGHTS, text: SAMPLE_TEXT, sizePx: SAMPLE_SIZE_PX },
    );
    for (const family of families) {
      const [regular, medium, semibold] = widthsByFamily[family] ?? [];
      expect(medium, `${family} 500 is wider than 400`).toBeGreaterThan(regular ?? Infinity);
      expect(semibold, `${family} 600 is wider than 500`).toBeGreaterThan(medium ?? Infinity);
    }
  });
});
