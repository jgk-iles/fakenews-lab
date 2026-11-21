# PostHog Self-driving setup report

## Summary

PostHog Self-driving is configured for the Daily Fabrication web application. Session Replay, Error Tracking, and Support were enabled, and the health, error-tracking, and support ticket signal sources were turned on. Findings will begin appearing in the [Self-driving inbox](https://eu.posthog.com/project/360466/inbox) within about 30 minutes as fresh data arrives.

## AI data processing

Approved.

## GitHub

Connected before this setup. GitHub Issues was not selected as an additional Self-driving source.

## Products enabled

| Product | Status | Notes |
| --- | --- | --- |
| Session Replay | enabled | This is a web app using `@posthog/next`; its client configuration has no replay-disabling override. No recordings were present during setup. |
| Error Tracking | enabled | The client configuration has no exception-capture disabling override. No active issues were found during the probe. |
| Support | enabled | Support tickets will reach the inbox once an inbound channel is connected. |

## Signal sources

| Signal source | Action | Notes |
| --- | --- | --- |
| `health_checks` / `health_issue` | enabled | Setup and instrumentation health findings are enabled. |
| `error_tracking` / `issue_created` | enabled | New error issues feed Self-driving. |
| `error_tracking` / `issue_reopened` | enabled | Reopened error issues feed Self-driving. |
| `error_tracking` / `issue_spiking` | enabled | Spiking error issues feed Self-driving. |
| `conversations` / `ticket` | enabled | Idle until a Support inbound channel is configured. |
| `signals_scout` / `cross_source_issue` | on by default | No opt-out row existed, so scout findings already reach the inbox. |
| `logs` / `alert_state_change` | skipped | No evidence that PostHog Logs is in use. |
| `endpoints` / endpoint failure sources | skipped | Endpoint usage could not be verified with the available MCP permissions. |
| Session Replay source | not created | Replay Vision scanners are the supported route for replay findings. |

## Connected tools

No external connected-tool responders were selected. The warehouse had no connected external sources at setup time.

| Tool | Status |
| --- | --- |
| GitHub Issues | not used |
| Linear | not used |
| Jira | not used |
| Sentry | not used |
| Zendesk | not used |

## Scout troop

### Enabled scouts

| Scout | Why it is enabled |
| --- | --- |
| General | Connects related findings across the product. |
| Product analytics | Watches reader and subscription journeys for meaningful flow regressions. |
| Revenue analytics | Covers the Stripe-backed subscription surface and revenue-capture configuration. |
| Observability gaps | Identifies important product events that lack analytic coverage. |
| Paywall subscription journey | Custom coverage for the product-specific paywall-to-paid path. |

The operational **Inbox validation** scout remains enabled. It runs report follow-up checks and sits outside the normal troop ceiling.

The remaining 25 built-in specialists are disabled to keep the troop selective. Error Tracking is covered by the native error sources; Session Replay is covered by the Replay Vision scanners below. Other specialists were not enabled because this project did not show active evidence for their surfaces.

| Capacity | Value |
| --- | --- |
| Daily scout-run budget | 100 runs |
| Runs used today | 0 |
| Runs remaining today | 100 |
| Enabled-scout cap | 250 |
| Free non-operational/custom slots at initial tuning | 249 |
| Announcement | Scouts are in early access. Each project gets up to 100 scout runs a day. Contact team-self-driving@posthog.com if you need more. |

## Custom scouts

### Created

| Scout | Surface and discriminator | Why this is custom coverage |
| --- | --- | --- |
| Paywall subscription journey | Watches the sequence from paywall exposure through subscription start and recorded activation. Its discriminator is a sustained stage-to-stage conversion loss with broad reader reach versus the recent baseline. | The generic product-analytics scout watches saved flows broadly; this scout owns the domain-specific paywall, checkout, and webhook activation seam evidenced by `components/Paywall.tsx`, `app/actions/checkout.ts`, and `lib/subscriptions.ts`. |

Considered but not created: a separate checkout-reliability scout. It was ruled out because the repository does not capture a dedicated checkout-failure signal; Error Tracking already covers thrown failures, and a second scout would be speculative and duplicative.

The approved custom scout is enabled and emits to the inbox daily. If it becomes noisy, set its config's `emit` option to `false` in PostHog to switch it to dry-run.

## Replay Vision scanners

A Replay Vision scanner is an LLM that watches individual session recordings on a schedule and pushes qualified findings to the inbox. These are the only items in this setup that spend Replay Vision quota. Scanner findings arrive at half weight and must be corroborated before a report is promoted.

| Brief | Scanner | Status | Query scope | Sampling | Current estimate |
| --- | --- | --- | --- | ---: | --- |
| Breakage monitor | Reader experience breakage | created | Recordings that visited `/article/`, the core article/paywall flow where readers consume content and begin subscribing. | 100% | 0 matched sessions over 7 days; 0 observations and 0 credits/month at creation. |
| Frustration monitor | User frustration monitor | created | Recordings containing a rage-click. | 100% | 0 matched sessions over 7 days; 0 observations and 0 credits/month at creation. |

Both scanners are enabled and configured to emit findings to Self-driving. Session Replay had no recordings during setup, so they are armed and will begin working when new recordings arrive. Replay Vision budget was healthy at setup: 7,500 credits remained, with no credits used or projected by existing scanners.

## Files modified or created

| File | Change |
| --- | --- |
| `posthog-self-driving-report.md` | Created this setup report. |

No application source files were modified.

## Follow-ups

- [ ] Connect an inbound Support channel (email, inbox, or Slack) in PostHog so the enabled Support ticket responder can receive tickets.
- [ ] Generate production traffic through the deployed PostHog-enabled web app. The two Replay Vision scanners are ready, but need new session recordings before they can observe anything.
- [ ] If Endpoint monitoring is used, grant the MCP connection `endpoint:read` and rerun this setup to enable endpoint failure responders.
- [ ] The project profile was not available yet when read; it began building automatically. Re-run later if you want scouting choices recalibrated from observed usage.
- [ ] The MCP connection did not have event/property schema-read scopes, so event taxonomy validation for the custom scout could not be performed through the API. The scout was grounded in the existing repository event contract; reauthorize those scopes if you want schema verification in a later run.

## What happens next

Fresh scout configurations are picked up by the coordinator within about 30 minutes. Runs draw from this project's 100-runs-per-day early-access budget, findings cluster into reports in the [Self-driving inbox](https://eu.posthog.com/project/360466/inbox), and immediately actionable reports can start coding tasks.

Self-driving work is billed to the PostHog organization and constrained by the organization's Self-driving billing limit. Review the current terms and limit at [organization billing](https://eu.posthog.com/organization/billing).
