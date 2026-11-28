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

  const form = await findCardForm(page);
  const type = (selector, text) =>
    form.locator(selector).pressSequentially(text, { delay: 30 + rand() * 50 });

  if (form.layout === "elements") {
    // Current Checkout: the form lives in a Stripe Elements iframe.
    await type("#payment-numberInput", "4242424242424242");
    await type("#payment-expiryInput", "1234");
    await type("#payment-cvcInput", "123");
    const name = form.locator("#payment-nameInput");
    if (await name.isVisible().catch(() => false)) await type("#payment-nameInput", "Sim Reader");
    const country = form.locator("#payment-countryInput");
    if (await country.isVisible().catch(() => false)) await country.selectOption("GB").catch(() => {});
    const postal = form.locator("#payment-postalCodeInput");
    if (await postal.isVisible().catch(() => false)) await postal.fill("SW1A 1AA");
    // Don't sign the bot up for Stripe Link.
    const link = form.locator("#payment-linkOptInInput");
    if (await link.isChecked().catch(() => false)) await link.uncheck().catch(() => {});
    await form.locator('[data-testid="payment-form-submit-button"]').click();
  } else {
    // Older Checkout layout: inputs directly on the page.
    await type("#cardNumber", "4242424242424242");
    await type("#cardExpiry", "1234");
    await type("#cardCvc", "123");
    await type("#billingName", "Sim Reader");
    const postal = page.locator("#billingPostalCode");
    if (await postal.isVisible().catch(() => false)) await postal.fill("SW1A 1AA");
    const link = page.locator("#enableStripePass");
    if (await link.isChecked().catch(() => false)) await link.uncheck().catch(() => {});
    await page.locator('button[type="submit"].SubmitButton, button.SubmitButton').first().click();
  }
  await page.waitForURL(/checkout=success/, { timeout: 60000 });
}

/**
 * Finds the card form. Checkout now renders it inside a Stripe Elements
 * iframe (#payment-numberInput); older sessions put #cardNumber on the page.
 * Opens the card accordion first when several payment methods are on.
 */
async function findCardForm(page) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) {
      const accordion = frame.locator('[data-testid="card-accordion-item-button"], button[value="card"]').first();
      if (await accordion.isVisible().catch(() => false)) await accordion.click().catch(() => {});
      if (await frame.locator("#payment-numberInput").isVisible().catch(() => false)) {
        return { layout: "elements", locator: (sel) => frame.locator(sel) };
      }
      if (await frame.locator("#cardNumber").isVisible().catch(() => false)) {
        return { layout: "legacy", locator: (sel) => frame.locator(sel) };
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error("Couldn't find Stripe Checkout's card form (no #payment-numberInput or #cardNumber).");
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
