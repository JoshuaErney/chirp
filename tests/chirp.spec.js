const { test, expect } = require('@playwright/test');
const path = require('node:path');

const root = path.join(__dirname, '..');
const toasts = page => page.locator('.chirptoast');

const load = async (page, { before = '' } = {}) => {
    await page.setContent(`<!DOCTYPE html><html lang="en"><body><button id="outside">Outside</button><script>${before}</script></body></html>`);
    await page.addStyleTag({ path: path.join(root, 'css/chirp.css') });
    await page.addScriptTag({ path: path.join(root, 'js/chirp.js') });
};

// Creates a toast and returns its ID. Functions can't cross into the page, so
// tests that need callbacks call page.evaluate directly.
const show = (page, options) => page.evaluate(o => chirp.toast(o), options);
const showForever = (page, options) => page.evaluate(o => chirp.toast({ ...o, duration: Infinity }), options);

test.describe('content', () => {
    test('titles, messages and button text are never parsed as HTML', async ({ page }) => {
        await load(page);
        const html = '<img src=x onerror="window.hacked = true">';
        await showForever(page, { title: html, message: html, primaryButton: { text: html } });
        await expect(page.locator('.chirp-title')).toHaveText(html);
        await expect(page.locator('.chirp-message')).toHaveText(html);
        await expect(page.locator('.chirp-button')).toHaveText(html);
        await expect(page.locator('.chirptoast img')).toHaveCount(0);
        expect(await page.evaluate(() => window.hacked)).toBeUndefined();
    });

    test('text that looks like HTML logs one warning per field', async ({ page }) => {
        const warnings = [];
        page.on('console', message => message.type() === 'warning' && warnings.push(message.text()));
        await load(page);
        await show(page, { title: 'if a < b && c > d', message: 'Tom & Jerry <3', customHTML: '<b>fine</b>' });
        expect(warnings).toEqual([]);
        await show(page, { message: '<b>Bold</b>' });
        await show(page, { message: 'Tom &amp; Jerry', primaryButton: { text: '<i>Go</i>' } });
        expect(warnings).toHaveLength(2);
        expect(warnings[0]).toContain('"message" looks like HTML');
        expect(warnings[1]).toContain('"button text" looks like HTML');
    });

    test('customHTML is rendered as HTML', async ({ page }) => {
        await load(page);
        await showForever(page, { customHTML: '<strong>Bold</strong>' });
        await expect(page.locator('.chirptoast strong')).toHaveText('Bold');
    });

    test('toasts created together get different IDs', async ({ page }) => {
        await load(page);
        const ids = await page.evaluate(() => [1, 2, 3].map(n => chirp.toast({ message: n })));
        expect(new Set(ids).size).toBe(3);
    });

    test('the page can define its own el, ICONS and ANIM_DURATION', async ({ page }) => {
        await load(page, { before: 'const el = 1, ICONS = 2, ANIM_DURATION = 3;' });
        expect(await page.evaluate(() => typeof window.chirp.toast)).toBe('function');
    });
});

test.describe('timers', () => {
    test.beforeEach(async ({ page }) => {
        await page.clock.install();
        await load(page);
    });

    test('a toast closes after toastLife and fires onTimeout once', async ({ page }) => {
        await page.evaluate(() => {
            window.timeouts = 0;
            chirp.toast({ message: 'Hi', onTimeout: () => window.timeouts++ });
        });
        await page.clock.runFor(4900);
        await expect(toasts(page)).toHaveCount(1);
        await page.clock.runFor(500);
        await expect(toasts(page)).toHaveCount(0);
        expect(await page.evaluate(() => window.timeouts)).toBe(1);
    });

    test('onTimeout does not fire after a manual dismiss', async ({ page }) => {
        await page.evaluate(() => {
            window.timeouts = 0;
            chirp.despawnToast(chirp.toast({ message: 'Hi', onTimeout: () => window.timeouts++ }));
        });
        await page.clock.runFor(10000);
        expect(await page.evaluate(() => window.timeouts)).toBe(0);
    });

    test('duration overrides toastLife, and Infinity never closes', async ({ page }) => {
        await show(page, { message: 'short', duration: 1000 });
        await showForever(page, { message: 'forever' });
        await page.clock.runFor(1400);
        await expect(toasts(page)).toHaveText(['forever']);
        await page.clock.runFor(3600000);
        await expect(toasts(page)).toHaveText(['forever']);
    });

    test('hovering pauses the timer', async ({ page }) => {
        await show(page, { message: 'Hi', duration: 2000, progress: true });
        await page.clock.runFor(1000);
        await toasts(page).dispatchEvent('pointerenter');
        await expect(page.locator('.chirp-progress')).toHaveCSS('animation-play-state', 'paused');
        await page.clock.runFor(60000);
        await expect(toasts(page)).toHaveCount(1);
        await toasts(page).dispatchEvent('pointerleave');
        await page.clock.runFor(900);
        await expect(page.locator('.chirptoast:not(.chirp-exit)')).toHaveCount(1);
        await page.clock.runFor(500);
        await expect(toasts(page)).toHaveCount(0);
    });

    test('keyboard focus pauses the timer', async ({ page }) => {
        await show(page, { message: 'Hi', duration: 2000, dismissable: true });
        await page.locator('#outside').focus();
        await page.keyboard.press('Tab');
        await expect(page.locator('.chirp-close')).toBeFocused();
        await page.clock.runFor(60000);
        await expect(toasts(page)).toHaveCount(1);
        await page.keyboard.press('Shift+Tab');
        await page.clock.runFor(2500);
        await expect(toasts(page)).toHaveCount(0);
    });

    test('update changes the toast and restarts its timer', async ({ page }) => {
        const id = await show(page, { title: 'Upload', message: '10%', type: 'info', icon: true });
        await page.clock.runFor(4000);
        expect(await page.evaluate(i => chirp.update(i, { message: 'Done', type: 'success' }), id)).toBe(true);
        await expect(page.locator('.chirp-title')).toHaveText('Upload');
        await expect(page.locator('.chirp-message')).toHaveText('Done');
        await expect(toasts(page)).toHaveAttribute('data-type', 'success');
        await page.clock.runFor(4000);
        await expect(toasts(page)).toHaveCount(1);
        await page.clock.runFor(1500);
        expect(await page.evaluate(i => chirp.update(i, { message: 'Late' }), id)).toBe(false);
    });

    test('dedupe reuses the open toast and extends its life', async ({ page }) => {
        const first = await show(page, { title: 'Oops', message: 'one', type: 'error', dedupe: true });
        await page.clock.runFor(4000);
        const second = await show(page, { title: 'Oops', message: 'two', type: 'error', dedupe: true });
        expect(second).toBe(first);
        await page.clock.runFor(4000);
        await expect(page.locator('.chirp-message')).toHaveText(['two']);
        await page.clock.runFor(1500);
        await expect(toasts(page)).toHaveCount(0);
    });
});

test.describe('promise', () => {
    test.beforeEach(async ({ page }) => {
        await page.clock.install();
        await load(page);
    });

    test('a slow promise keeps its toast until it settles', async ({ page }) => {
        await page.evaluate(() => {
            window.tracked = chirp.promise({
                promise: new Promise(resolve => { window.finish = resolve; }),
                loadingMessage: 'Saving...',
                successMessage: file => `Saved ${file}`,
            });
        });
        await page.clock.runFor(60000);
        await expect(toasts(page)).toHaveText(['Saving...']);
        expect(await page.evaluate(() => { window.finish('a.txt'); return window.tracked; })).toBe('a.txt');
        await expect(toasts(page)).toHaveText(['Saved a.txt']);
        await expect(toasts(page)).toHaveAttribute('data-type', 'success');
        await expect(page.locator('.chirp-spinner')).toHaveCount(0);
        await page.clock.runFor(4500);
        await expect(toasts(page)).toHaveCount(1);
        await page.clock.runFor(1000);
        await expect(toasts(page)).toHaveCount(0);
    });

    test('a rejection shows the error and still rejects', async ({ page }) => {
        const caught = await page.evaluate(() => chirp.promise({
            promise: Promise.reject(new Error('offline')),
            errorMessage: error => `Failed: ${error.message}`,
        }).catch(error => error.message));
        expect(caught).toBe('offline');
        await expect(toasts(page)).toHaveText(['Failed: offline']);
        await expect(toasts(page)).toHaveAttribute('data-type', 'error');
    });

    test('the loading spinner is an open ring', async ({ page }) => {
        await page.evaluate(() => { chirp.promise({ promise: new Promise(() => {}) }); });
        await expect(page.locator('.chirp-spinner circle')).toHaveCSS('fill', 'none');
    });
});

test.describe('interaction', () => {
    test('Enter on a button runs its action, then closes the toast', async ({ page }) => {
        await load(page);
        await page.evaluate(() => {
            window.clicks = 0;
            chirp.toast({ message: 'Hi', dismissable: true, duration: Infinity, primaryButton: { text: 'Go', onClick: () => window.clicks++ } });
        });
        await page.getByRole('button', { name: 'Go' }).focus();
        await page.keyboard.press('Enter');
        await expect(toasts(page)).toHaveCount(0);
        expect(await page.evaluate(() => window.clicks)).toBe(1);
    });

    test('keepOpen leaves the toast open, and onClick is optional', async ({ page }) => {
        await load(page);
        await showForever(page, { message: 'Hi', primaryButton: { text: 'Stay', keepOpen: true }, secondaryButton: { text: 'Leave' } });
        await page.getByRole('button', { name: 'Stay' }).click();
        await page.waitForTimeout(400);
        await expect(toasts(page)).toHaveCount(1);
        await page.getByRole('button', { name: 'Leave' }).click();
        await expect(toasts(page)).toHaveCount(0);
    });

    test('closeOnButtonClick: false keeps toasts open unless a button sets keepOpen: false', async ({ page }) => {
        await load(page);
        await page.evaluate(() => { chirp.options.closeOnButtonClick = false; });
        await showForever(page, { message: 'Hi', primaryButton: { text: 'Stay' }, secondaryButton: { text: 'Leave', keepOpen: false } });
        await page.getByRole('button', { name: 'Stay' }).click();
        await expect(page.locator('.chirp-exit')).toHaveCount(0);
        await expect(toasts(page)).toHaveCount(1);
        await page.getByRole('button', { name: 'Leave' }).click();
        await expect(toasts(page)).toHaveCount(0);
    });

    for (const [name, dismiss] of [
        ['the close button', page => page.getByRole('button', { name: 'Close' }).click()],
        ['a click on the toast', page => page.locator('.chirp-message').click()],
        ['Escape', page => page.getByRole('button', { name: 'Close' }).press('Escape')],
    ]) {
        test(`${name} dismisses a dismissable toast`, async ({ page }) => {
            await load(page);
            await showForever(page, { message: 'Hi', dismissable: true });
            await dismiss(page);
            await expect(toasts(page)).toHaveCount(0);
        });
    }

    test('focus moves to the next toast, then back to where it was', async ({ page }) => {
        await load(page);
        await showForever(page, { message: 'one', dismissable: true });
        await showForever(page, { message: 'two', dismissable: true });
        await page.locator('#outside').focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(toasts(page)).toHaveCount(1);
        await expect(page.locator('.chirp-close')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(toasts(page)).toHaveCount(0);
        await expect(page.locator('#outside')).toBeFocused();
    });

    test('clicks between toasts reach the page', async ({ page }) => {
        await load(page);
        await showForever(page, { message: 'one' });
        await showForever(page, { message: 'two' });
        await page.waitForTimeout(600);
        const hit = await page.evaluate(() => {
            const [a, b] = [...document.querySelectorAll('.chirptoast')].map(n => n.getBoundingClientRect()).sort((x, y) => x.top - y.top);
            return document.elementFromPoint(a.left + 10, (a.bottom + b.top) / 2).closest('.chirp-toaster');
        });
        expect(hit).toBeNull();
    });
});

test.describe('stacking and callbacks', () => {
    test('each position has its own stack', async ({ page }) => {
        await load(page);
        await showForever(page, { message: 'a', location: 'top-left' });
        await showForever(page, { message: 'b', location: 'bottom-right' });
        await expect(page.locator('[data-position="top-left"] .chirptoast')).toHaveText(['a']);
        await expect(page.locator('[data-position="bottom-right"] .chirptoast')).toHaveText(['b']);
    });

    test('maxToasts evicts the oldest expiring toast and fires onDespawn', async ({ page }) => {
        await load(page);
        const removed = await page.evaluate(() => {
            const log = [];
            chirp.options.maxToasts = 2;
            chirp.options.onDespawn = toast => log.push(toast.textContent);
            chirp.toast({ message: 'waiting', duration: Infinity });
            chirp.toast({ message: 'old' });
            chirp.toast({ message: 'new' });
            return log;
        });
        expect(removed).toEqual(['old']);
        await expect(toasts(page)).toHaveText(['waiting', 'new']);
    });

    test('a throwing callback is reported and does not break cleanup', async ({ page }) => {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await load(page);
        await page.evaluate(() => {
            window.despawned = 0;
            chirp.options.onDespawn = () => window.despawned++;
            chirp.despawnToast(chirp.toast({ message: 'Hi' }), () => { throw new Error('from onClosed'); });
        });
        await expect(page.locator('.chirp-toaster')).toHaveCount(0);
        expect(errors).toEqual(['from onClosed']);
        expect(await page.evaluate(() => window.despawned)).toBe(1);
    });

    test('clearAll removes everything', async ({ page }) => {
        await load(page);
        await showForever(page, { message: 'a', location: 'top-left' });
        await showForever(page, { message: 'b' });
        await page.evaluate(() => chirp.clearAll());
        await expect(page.locator('.chirp-toaster')).toHaveCount(0);
    });
});

test.describe('accessibility', () => {
    test('announces visible text through ariaNotify', async ({ page }) => {
        await load(page);
        const calls = await page.evaluate(() => {
            const log = [];
            document.ariaNotify = (text, options) => log.push([text, options.priority]);
            chirp.toast({ title: 'Saved', message: 'All good', type: 'success', dismissable: true });
            chirp.toast({ message: 'Broken', type: 'error', primaryButton: { text: 'Retry' } });
            return log;
        });
        expect(calls).toEqual([['Saved. All good', 'normal'], ['Broken. Actions available', 'high']]);
    });

    test('falls back to live regions without ariaNotify', async ({ page }) => {
        await load(page);
        await page.evaluate(() => {
            document.ariaNotify = undefined;
            chirp.toast({ message: 'Saved' });
            chirp.toast({ message: 'Broken', type: 'error' });
        });
        await expect(page.locator('[aria-live="polite"]')).toHaveText('Saved');
        await expect(page.locator('[aria-live="assertive"]')).toHaveText('Broken');
    });

    const luminance = ([r, g, b]) => {
        const [R, G, B] = [r, g, b].map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * R + 0.7152 * G + 0.0722 * B;
    };
    const contrast = (a, b) => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    };

    for (const colorScheme of ['light', 'dark']) {
        test(`text meets 4.5:1 contrast in ${colorScheme} mode`, async ({ page }) => {
            await page.emulateMedia({ colorScheme });
            await load(page);
            const colours = await page.evaluate(() => {
                chirp.options.maxToasts = 99;
                const rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);
                const found = [];
                for (const theme of [null, 'brutalist']) {
                    for (const type of [null, 'success', 'error', 'warning', 'info']) {
                        const id = chirp.toast({ message: 'Hi', type, theme, primaryButton: { text: 'A' }, secondaryButton: { text: 'B' } });
                        const toast = document.getElementById(id);
                        for (const node of [toast, ...toast.querySelectorAll('button')]) {
                            const style = getComputedStyle(node);
                            found.push([`${theme} ${type} ${node.className}`, rgb(style.color), rgb(style.backgroundColor)]);
                        }
                    }
                }
                return found;
            });
            expect(colours).toHaveLength(30);
            for (const [name, fg, bg] of colours) {
                expect.soft(contrast(fg, bg), name).toBeGreaterThanOrEqual(4.5);
            }
        });
    }

    for (const theme of [undefined, 'glass', 'brutalist']) {
        test(`dark mode darkens the ${theme ?? 'default'} theme`, async ({ page }) => {
            await page.emulateMedia({ colorScheme: 'dark' });
            await load(page);
            await showForever(page, { message: 'Hi', type: 'info', theme });
            const text = await toasts(page).evaluate(n => getComputedStyle(n).color.match(/[\d.]+/g).map(Number));
            expect(luminance(text)).toBeGreaterThan(0.3);
        });
    }

    test('forced colors replace the type colours', async ({ page }) => {
        await page.emulateMedia({ forcedColors: 'active' });
        await load(page);
        await showForever(page, { message: 'plain' });
        await showForever(page, { message: 'typed', type: 'error' });
        const [plain, typed] = await toasts(page).evaluateAll(nodes => nodes.map(n => {
            const { color, backgroundColor } = getComputedStyle(n);
            return [color, backgroundColor];
        }));
        expect(typed).toEqual(plain);
    });
});

for (const location of ['top-right', 'top-center', 'bottom-left']) {
    test(`${location} toasts fit a 320px screen`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 256 });
        await load(page);
        await showForever(page, { title: 'T', message: 'long'.repeat(60), location, dismissable: true });
        await page.waitForTimeout(600);
        const box = await toasts(page).boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(320);
    });
}

test('the built ES module works', async ({ page }) => {
    const fs = require('node:fs');
    const file = path.join(root, 'dist/chirp.mjs');
    test.skip(!fs.existsSync(file), 'Run `npm run build` first');
    await page.setContent('<!DOCTYPE html><body></body>');
    await page.addScriptTag({ type: 'module', content: `${fs.readFileSync(file, 'utf8').replace(/export default/, 'window.built =')}` });
    await page.waitForFunction(() => window.built);
    await page.evaluate(() => window.built.toast({ message: 'From ESM' }));
    await expect(toasts(page)).toHaveText(['From ESM']);
});

test('every demo button works without errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`file://${path.join(root, 'index.html')}`);
    for (const button of await page.locator('main button').all()) {
        await button.evaluate(node => node.click());
        await expect(toasts(page).first()).toBeVisible();
    }
    await page.waitForTimeout(2500); // Let the promise demos settle
    expect(errors).toEqual([]);
});
