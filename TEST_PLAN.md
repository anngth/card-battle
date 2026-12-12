# Public release test plan

CI runs the checks below on each pull request. Review production dependency advisories before publishing a playable release.

| Case | Expected result | Check |
| --- | --- | --- |
| Clean build | `npm ci` followed by `npm run build` produces all three packages in a fresh checkout. | CI |
| Lint | ESLint's recommended JavaScript and TypeScript checks pass with zero warnings. | CI |
| Auth | Registration grants starter cards and creates zeroed stats. Duplicate registration, an incorrect password and an unauthenticated profile request are rejected. Login and refresh issue a usable session. | CI integration |
| Decks | A 19-card deck is rejected. A valid 20-card deck can be created, edited, listed and deleted by its owner. | CI integration |
| Ranked PvP | Two clients authenticate over WebSocket, queue valid decks and see the same match ID. A legal play updates both boards and ending the turn switches the active player. Surrender and disconnect record a result and update wins and losses. | CI integration |
| Combat victory | A lethal attack reduces the opponent's health to zero. Both clients see the winner, and the match increments one win and one loss. | CI integration |
| Concurrent matchmaking | Three players queue while one cancels an in-flight pairing. The remaining two play one match. The cancelled player can queue again, and an active player cannot join a second match. | CI integration |
| Result retry | A test failure during the loser's stats update rolls back the result and both stats updates. Once writes are possible again, the server records and broadcasts the result once. | CI integration |
| Game rules | Existing property tests cover abilities, target validation, effect order, cooldowns, buffs, and draw and summon effects. | CI unit and property tests |
| Frontend session | The auth store persists a session across rehydration and clears it on logout. | CI frontend tests |
| Starter decks | A newly registered Wei, Shu and Wu user can build a deck of at least 20 from the default collection with the Deck Builder's two-copy limit. | CI release |
| Existing accounts | Booting with a database from before the Neutral starter set grants the cards once and preserves their quantities on the next boot. | CI release |
| Deck Builder and routing | In a browser, register, create and edit a deck, cancel matchmaking, attack the opponent, and finish a game in two sessions. The deck still appears after reloading a nested URL. | CI browser |
| Battle views | At battle start, update and end, each participant sees their own hand and the opponent's hand count. The same rules apply to saved battle details. | CI integration |
| Deployment | Build and start Docker Compose with a clean volume and run the browser suite through the frontend's Nginx proxy. | CI Compose |

## Run the automated checks

```sh
npm ci
npm run lint
npm run build
npm test
```

The integration and release suites require Node 24+ and a disposable local PostgreSQL instance. Use a test role with permission to create databases. Each suite creates and removes its own uniquely named database, starts the compiled backend on an ephemeral loopback port, and leaves the database in the connection URL alone. Use the test backend directly over HTTP and WebSocket.

```sh
export TEST_DATABASE_URL='postgres://review:local-test-password@127.0.0.1:5432/postgres'
npm run test:integration
npm run test:release
```

The PostgreSQL URL above is an example for an instance and role that already exist. The integration and release suites both use the default seed.

For the browser test, start Docker and run the Compose smoke test with Docker Compose 2.24.4 or newer.

```sh
npx playwright install chromium
npm run test:compose
npm audit
```

The Compose script uses a temporary project name and database volume and exposes only the frontend on a loopback port. To test an already running local environment, set `TEST_BROWSER_ORIGIN` to its URL and run `npm run test:browser` against disposable data. Set `PLAYWRIGHT_CHANNEL=msedge` to use an installed Microsoft Edge.
