# Code0 development log

Code0 ran with Codex as its provider. Claude Code was used for the base application, code review and browser testing, so the entries below say which tool did what.

## Task 1: Change history panel

**Asked for:** a panel on the flag page showing who changed what and when, using the existing history API, with loading, empty and error states.

**What Code0 did:** it read the API and the flag page first and submitted a six-step plan. After I approved the plan, it added the `FlagHistory` component, its types and the API call. I added three requirements on approval: no "undefined" for newly created flags, readable values, and an editor that keeps working if history fails.

![Code0's plan waiting for approval](screenshots/code0-task1-plan.png)

**Problem found in review:** the first version passed all tests, but it cleared the list before every refresh. The history flickered after each save and disappeared if the refresh failed.

**Second request:** keep the old entries visible during a refresh, without showing one flag's history on another flag's page. Code0 removed the reset and added a React `key` for each flag. That also fixed an existing bug where a slow response could show the wrong flag.

**Verification:** Code0's own browser checks used simulated API responses because the demo would not start for it. The panel was then tested against the real API and database, with the history request deliberately slowed down and then blocked (run with Claude Code). Entries stayed visible in both cases.

![Code0's summary of the first version](screenshots/code0-task1-result.png)

## Task 2: Sample shop that uses the API

**Asked for:** a public `/shop` page that behaves like a separate app: it asks the evaluation API about one shopper, shows the matching checkout, picks up dashboard changes by itself and falls back to the classic checkout if RolloutLab cannot answer.

**What Code0 did:** it planned the work, then added the page, a public API call that never sends the dashboard's login token, and a shared list of reasons so the dashboard and shop explain decisions in the same words.

**Problem found in review:** the logic was right, but the two checkouts differed only in their heading, so the effect of a flag was hard to see.

**Second request:** make the checkouts clearly different, keep what the shopper typed while the decision stays the same, and announce only decision changes to screen readers.

**Verification:** Code0 ran the type check, tests and build, but could not run the demo or a browser in its environment. The page was then tested in two browser tabs against the real API and database (run with Claude Code): changing the rollout, switching the flag off, blocking the API, deleting the flag, slow replies for a previous shopper, and typing during checks.

**Known trade-off:** if the decision changes while someone is typing, the checkout is replaced and the typed address is lost. A real shop should decide once and keep that answer for the whole checkout.

![Code0's summary of the finished shop](screenshots/code0-task2-result.png)

## Task 3: Frontend regression tests

**Asked for:** tests for six workflows that had gone wrong or could easily go wrong, faking only the network, with proof that each test can fail.

**What Code0 did:** it added six tests that use the real pages, and made `npm test` run the server and client suites together.

**Problem along the way:** Code0 stopped because PowerShell blocked the `npm` script. Using `npm.cmd` solved it.

**Verification:** Code0 marked its break-and-restore checks as done. They were then repeated independently (run with Claude Code): each feature was broken on purpose, and each time only the matching test failed. All tests passed again once the code was restored.

| Change made on purpose | Test that failed |
|---|---|
| Turning on ignores the rollout on screen | Turns on the flag at the displayed rollout |
| A 409 no longer offers a reload | Shows the conflict message and Reload flag |
| A failed preview keeps the old users | Clears sample users when a new preview fails |
| A failed refresh clears the history | Keeps the previous history visible |
| The shop shows the new checkout on failure | Falls back to classic checkout |
| The shop accepts late replies | Ignores a late response for the previous shopper |

## Task 4: Security review and fixes

**Asked for:** a read-only review by Code0's Security Reviewer, covering sign-in, access control, input validation, injection, rate limits, error messages and the public endpoint.

**What Code0 found:** no critical or high-severity issues, and three findings. Each one was decided separately:

| Finding | Decision | Reason |
|---|---|---|
| Medium: the public API returned the reason, which revealed who is on the always-on list | Fixed | Other apps only need on or off. Signed-in admins still see the reason |
| Medium: tokens stayed valid for eight hours, even after a password change | Fixed in part | Setting a password now cancels earlier tokens, and they last two hours. Sign-out stays local because the demo account is shared |
| Low: sign-in limits are per IP address only | Declined | A per-email limit would let an attacker lock out the real user |

**What Code0 changed:** the public response, the shop's wording, and a token version that is checked against the database on every protected request. It also refused old tokens for an account that is deleted and created again, which was not in the request.

**Verification:** new tests cover the public response, token lifetime, password changes, deleted accounts and recreated accounts. The full suite passes with 32 server and 8 frontend tests. The running app was also checked in a browser (run with Claude Code): the public API returns no reason, the dashboard still explains decisions, and an invalid token leads back to the sign-in page.
