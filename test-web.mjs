import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  headless: false,
  executablePath: '/home/hsh/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-setuid-sandbox']
});

const context = await browser.newContext();
const page = await context.newPage();

// Listen to console logs
page.on('console', msg => {
  console.log(`[${msg.type()}] ${msg.text()}`);
});

page.on('pageerror', err => {
  console.error('[PAGE ERROR]', err.message);
});

await page.goto('http://localhost:3000');

// Take a screenshot
await page.screenshot({ path: '/tmp/aztec-web.png' });

console.log('Page loaded. Screenshot saved to /tmp/aztec-web.png');

// Wait for user to manually test
console.log('Waiting 60 seconds for manual testing...');
await new Promise(r => setTimeout(r, 60000));

await browser.close();
