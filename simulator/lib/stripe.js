/**
 * Pays on Stripe's hosted Checkout page with a test card. Test mode only:
 * 4242 4242 4242 4242 always succeeds and moves no money.
 *
 * Stripe's markup changes now and then; if paying fails, run one bot with
 * `node run.js --persona newsletter --force pay --headed` and watch.
 */
async function pay(page, rand) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
  // Stripe can pass through an intermediate URL first; wait for the session id.
  await page.waitForURL(/cs_(test|live)_/, { timeout: 15000 }).catch(() => {});
  const url = page.url();
  if (/cs_live_/.test(url)) {
    throw new Error("Checkout is a LIVE session; refusing to enter card details.");
  }
  if (!/cs_test_/.test(url)) {
    const { origin, pathname } = new URL(url);
    throw new Error(`Can't confirm Checkout is in test mode (no cs_test_ id in ${origin}${pathname.slice(0, 60)}); not entering card details.`);
  }

  // With more than one payment method on, card sits in an accordion.
  const cardTab = page.locator('[data-testid="card-accordion-item-button"]');
  if (await cardTab.isVisible({ timeout: 5000 }).catch(() => false)) await cardTab.click();

  const type = (selector, text) =>
    page.locator(selector).pressSequentially(text, { delay: 30 + rand() * 50 });

  await page.locator("#cardNumber").waitFor({ timeout: 20000 });
  await type("#cardNumber", "4242424242424242");
  await type("#cardExpiry", "1234");
  await type("#cardCvc", "123");
  await type("#billingName", "Sim Reader");

  const postal = page.locator("#billingPostalCode");
  if (await postal.isVisible().catch(() => false)) await postal.fill("SW1A 1AA");

  // Don't sign the bot up for Stripe Link.
  const link = page.locator("#enableStripePass");
  if (await link.isChecked().catch(() => false)) await link.uncheck().catch(() => {});

  await page.locator('button[type="submit"].SubmitButton, button.SubmitButton').first().click();
  await page.waitForURL(/checkout=success/, { timeout: 60000 });
}

/** Clicks Stripe's back link, which goes to the cancel_url. */
async function cancel(page) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
  const back = page.locator('[data-testid="business-link"], a.Header-backLink').first();
  await back.waitFor({ timeout: 20000 });
  await back.click();
  await page.waitForURL(/checkout=canceled/, { timeout: 30000 });
}

module.exports = { pay, cancel };
