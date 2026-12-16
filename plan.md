# Bank Offer Ingestion Plan

## Goal

Replace the seed-only offer catalog with a refreshable, on-device ingestion flow for the nine configured bank promotion pages. Fetch pages, use the user's selected AI provider to extract offers into the app's shared model, validate the results, and persist successful updates locally without adding an app-owned backend.

## Architecture and operating constraints

- Keep live catalog reads and writes behind `OfferRepository`; retain seed offers as the initial fallback.
- Store native AI provider keys in OS-backed secure storage. On web, keep keys in session storage only.
- Update offers per bank. A failed or invalid source must preserve that bank's last-known offers while other banks may update.
- Require the caller to provide a source-permission policy. Respect robots.txt, request timeouts and size limits, crawl delays, and access restrictions; do not follow redirects or bypass blocks.
- Treat scheduled refresh as best-effort because mobile operating systems control background execution and web browsers do not guarantee it.
- Report refresh time and per-bank failures; do not claim a refresh succeeded when the selected provider key is unavailable.

## Work and status

| Priority | Issue | Work | Status |
| --- | --- | --- | --- |
| 1 | #4 | Persist a validated live offer catalog behind `OfferRepository`, including refresh metadata and seed fallback. | **Complete** — merged as PR #14. |
| 2 | #5 | Configure OpenAI, Claude, and Gemini; store keys securely on native platforms and session-only on web; validate structured extraction. | **Complete** — merged as PR #15. |
| 3 | #6 | Fetch the nine bank sources, enforce source and robots policies, extract and validate offers, update successful banks only, and report per-bank failures. | **Implementation complete; PR under review.** Keep the issue open until the PR is merged. |
| 4 | #7 | Add manual refresh controls, visible refresh status and per-bank errors, and a configurable preferred daily refresh time. | **Pending.** Depends on issues #4–#6. |
| 5 | #8 | Add best-effort platform background scheduling and end-to-end verification for refresh, persistence, and failure handling. | **Pending.** Depends on issues #4–#7. |

## Remaining sequence

1. Review and merge the issue #6 pull request; close issue #6 after merge.
2. Implement and merge issue #7's manual controls and refresh settings.
3. Implement and merge issue #8's best-effort scheduler and end-to-end verification.

## Known limitations

Bank sites may change their pages, disallow automated access, block app-based requests, or impose terms that prevent fetching. CORS, network availability, provider quotas, and OS scheduling can also prevent updates. Failures should be surfaced and last-known valid offers retained; no restriction should be bypassed to make a refresh succeed.
