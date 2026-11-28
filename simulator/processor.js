/**
 * Artillery's entry point. Each scenario in artillery.yml names one of these
 * functions; each one runs a single visitor of that persona.
 *
 * Artillery hands us a page in its own context, but we need per-persona
 * device emulation, so the visitor gets a fresh context on the same browser
 * and Artillery's page just sits idle.
 */
const { visit } = require("./lib/journey");
const config = require("./config");

const runId = process.env.SIM_RUN_ID || new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");

function scenario(persona) {
  return async function (page, vuContext, events) {
    const result = await visit(page.context().browser(), persona, {
      runId,
      baseUrl: vuContext.vars.target,
      emit: (name) => events.emit("counter", `sim.${name}`, 1),
      log: process.env.SIM_DEBUG ? console.log : undefined,
    });
    events.emit("counter", `sim.outcome.${result.outcome}`, 1);
    events.emit("counter", "sim.posthog_events", result.events.sent);
    if (result.events.untagged) events.emit("counter", "sim.posthog_events_untagged", result.events.untagged);
    for (const [flag, variant] of Object.entries(result.variants)) {
      events.emit("counter", `sim.variant.${flag}.${variant}`, 1);
    }
    // Surfaces in Artillery's error count, as well as in sim.outcome.error.
    if (result.outcome === "error") throw new Error(result.steps.at(-1));
  };
}

// camelCase export per persona: "mobile-social" → mobileSocial
for (const name of Object.keys(config.personas)) {
  module.exports[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = scenario(name);
}
