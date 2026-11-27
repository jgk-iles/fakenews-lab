const { clerkSetup, setupClerkTestingToken, clerk } = require("@clerk/testing/playwright");
const { createClerkClient } = require("@clerk/backend");
const env = require("./env");

/**
 * Clerk for bots. Two things make this work on a development instance:
 *
 *  - A testing token (fetched with CLERK_SECRET_KEY) gets the bots past
 *    Clerk's bot protection, which would otherwise block every sign-up.
 *  - Test emails: any address with "+clerk_test" in it accepts the code
 *    424242 and no email is ever sent.
 *
 * The sign-up and sign-in modals are filled in through the real UI, so the
 * bot exercises the same flow as a person. If the UI step fails (Clerk's
 * markup changed, or your instance asks for something the bot doesn't know
 * how to fill), it falls back to creating/signing in the user through Clerk's
 * Backend API, so the run still produces a signed-in user.
 */
const TEST_CODE = "424242";

let setupPromise;
function ready() {
  if (!env.clerkPublishableKey || !env.clerkSecretKey) return Promise.resolve(false);
  if (!env.clerkSecretKey.startsWith("sk_test_")) {
    throw new Error("CLERK_SECRET_KEY is not a development key; the simulator only runs against a Clerk development instance.");
  }
  setupPromise ??= clerkSetup({
    publishableKey: env.clerkPublishableKey,
    secretKey: env.clerkSecretKey,
    dotenv: false,
  }).then(
    () => true,
    (err) => {
      console.error(
        `\n[simulator] Couldn't get a Clerk testing token (${err.errors?.[0]?.message || err.message}).\n` +
          "  Visitors will still browse and hit the paywall, but nobody will sign up.\n",
      );
      return false;
    },
  );
  return setupPromise;
}

let backend;
function api() {
  backend ??= createClerkClient({ secretKey: env.clerkSecretKey });
  return backend;
}

async function prepareContext(context) {
  if (await ready()) await setupClerkTestingToken({ context });
}

function signedIn(page, timeout = 20000) {
  return page
    .waitForFunction(() => Boolean(window.Clerk?.user), null, { timeout })
    .then(() => page.evaluate(() => window.Clerk.user.id));
}

async function closeModal(page) {
  await page.keyboard.press("Escape").catch(() => {});
  await page.locator(".cl-modalBackdrop").waitFor({ state: "detached", timeout: 3000 }).catch(() => {});
}

// Fills whatever the open Clerk modal asks for, up to the email code.
async function fillModal(page, email, rand) {
  const modal = page.locator(".cl-modalContent, .cl-cardBox").first();
  await modal.waitFor({ timeout: 15000 });

  const emailInput = modal.locator('input[name="emailAddress"], input[name="identifier"]').first();
  await emailInput.waitFor({ timeout: 10000 });
  await emailInput.pressSequentially(email, { delay: 20 + rand() * 60 });

  for (const [name, value] of [["firstName", "Sim"], ["lastName", "Reader"]]) {
    const input = modal.locator(`input[name="${name}"]`);
    if (await input.isVisible().catch(() => false)) await input.fill(value);
  }
  const password = modal.locator('input[name="password"]');
  if (await password.isVisible().catch(() => false)) {
    await password.fill(`Sim-${Math.random().toString(36).slice(2)}-Pw1!`);
  }
  const legal = modal.locator('input[name="legalAccepted"]');
  if (await legal.isVisible().catch(() => false)) await legal.check();

  await modal.locator("button.cl-formButtonPrimary").first().click();

  const code = page.locator('input[autocomplete="one-time-code"], input[name="code"], input[name^="codeInput"]').first();
  await code.waitFor({ timeout: 15000 });
  await code.click();
  await page.keyboard.type(TEST_CODE, { delay: 80 });
}

/** The sign-up modal is open. Completes it as `email`; returns the Clerk user id. */
async function completeSignUp(page, email, rand) {
  try {
    await fillModal(page, email, rand);
    return { userId: await signedIn(page), via: "ui" };
  } catch (err) {
    await closeModal(page);
    // The UI attempt may have got as far as creating the user.
    const existing = await api().users.getUserList({ emailAddress: [email] });
    if (!existing.data.length) {
      await api().users.createUser({ emailAddress: [email], skipPasswordRequirement: true });
    }
    await clerk.signIn({ page, emailAddress: email });
    return { userId: await signedIn(page), via: "api", uiError: err.message.split("\n")[0] };
  }
}

/** The sign-in modal is open. Signs in as an existing `email`. */
async function completeSignIn(page, email, rand) {
  try {
    await fillModal(page, email, rand);
    return { userId: await signedIn(page), via: "ui" };
  } catch (err) {
    await closeModal(page);
    await clerk.signIn({ page, emailAddress: email });
    return { userId: await signedIn(page), via: "api", uiError: err.message.split("\n")[0] };
  }
}

module.exports = { ready, api, prepareContext, completeSignUp, completeSignIn, closeModal };
