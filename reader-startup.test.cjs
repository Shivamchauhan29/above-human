'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function waitForRenderedSheet(page, selector = '.sheet') {
  await page.waitForFunction((sel) => {
    const sheets = document.querySelectorAll(sel);
    for (const sheet of sheets) {
      const canvas = sheet.querySelector('canvas');
      if (canvas && canvas.width > 0 && canvas.height > 0) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return true;
      }
      const img = sheet.querySelector('img');
      if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const rect = img.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return true;
      }
    }
    return false;
  }, selector);
}

async function main() {
  const siteUrl = process.argv[2];
  if (!siteUrl) {
    console.error('Usage: node reader-startup.test.cjs <site-url>');
    process.exit(1);
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    const wholePdfGets = [];
    const preJumpPageImages = new Set();
    let jumped = false;

    page.on('request', (req) => {
      let pathname = '';
      try {
        pathname = new URL(req.url()).pathname;
      } catch {
        return;
      }

      if (req.method() === 'GET' && pathname.toLowerCase().endsWith('.pdf')) {
        if (!req.headers().range) {
          wholePdfGets.push(req.url());
        } else if (!jumped) {
          preJumpPageImages.add(req.headers().range);
        }
      }

      if (!jumped && /\/pages\/[^/]+\/\d+\.(?:webp|jpg)$/i.test(pathname)) {
        preJumpPageImages.add(pathname);
      }
    });

    await page.goto(siteUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('.primary').click();

    await waitForRenderedSheet(page, '.sheet[aria-label="Page 1"]');

    assert.deepEqual(
      wholePdfGets,
      [],
      `Expected no whole PDF GET without Range header, got: ${wholePdfGets.join(', ')}`
    );
    assert.ok(
      preJumpPageImages.size > 0 && preJumpPageImages.size <= 4,
      `Expected at most 4 distinct full-size page images before first jump, got ${preJumpPageImages.size}`
    );

    const numInput = page.locator('#num');
    await numInput.click();
    await numInput.fill('12');
    jumped = true;
    await numInput.press('Enter');

    await waitForRenderedSheet(page, '.sheet[aria-label="Page 12"]');

    await page.locator('#back').click();
    await page.locator('#reader').waitFor({ state: 'hidden' });

    await page.locator('.primary').click();
    await waitForRenderedSheet(page, '.sheet[aria-label="Page 12"]');
    assert.equal(await page.locator('#num').inputValue(), '12');

    console.log('reader-startup.test.cjs passed');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
