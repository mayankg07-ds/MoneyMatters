# Fixes and learnings (December 2026)

What was broken, why, how it was fixed, and what to remember. Then AI feature ideas and the deployment guide.

**Check everything still works**

```bash
mvn test                                 # 154 tests, always on a private in-memory database
cd frontend && npm run lint && npm run build && npm run preview
```

Open the **built** app (`preview`), not only the dev server: learning 1 explains why.

## The learnings worth keeping

1. **Test the production build.** Lazy-loading the pages meant Chart.js tooltip defaults were set before the tooltip plugin was registered. Lint and build both passed, and the page was blank. Setup and defaults now live together in `lib/charts.js`, which every chart imports.
2. **A silent fallback is worse than an error.** Calculators had a second copy of the maths in the browser and used it whenever the API failed. The two copies disagreed, and nobody could tell which one was showing. One source of truth, and show the error.
3. **Derive state, don't patch it.** Holdings were adjusted by each transaction and never adjusted back on delete. Now the transactions are the truth and the holding is recalculated from them.
4. **React runs child effects before parent effects.** The token interceptor was attached in a parent `useEffect`, so each page's first request left without a token and got a 401. It is now attached in `useLayoutEffect`.
5. **Tests must not be able to reach production.** Loading `.env` and running `mvn test` would have used the real database. `TestDatabaseConfig` now overrides any environment variable.
6. **"Check, then insert" is a race.** A new user's first page fires several requests at once, each tried to create the user, and some failed. Use `INSERT ... ON CONFLICT DO NOTHING`.
7. **Check that your check works.** The first button sweep reported no dead buttons because it looked inside `<main>`, which the app did not have. Print how many things were tested.

## Backend fixes

### Security and errors
| Symptom | Cause | Fix |
|---|---|---|
| Anyone could read `/actuator/env` or shut the server down | Every actuator endpoint was exposed and public | Only `health` is exposed, without details |
| Bad input returned 500 and internal messages | One catch-all handler | `GlobalExceptionHandler` maps to 400, 404, 405, 409, 415 or 503; a 500 says nothing internal |
| Another user's record gave a different error from a missing one | Ownership was checked after lookup | Both return 404 |
| Random 500s for new users | Learning 6 | `UserRepository.insertIfAbsent` |

### Portfolio
| Symptom | Fix |
|---|---|
| Deleting a transaction left the holding wrong | `PortfolioLedgerService` replays all transactions through `LedgerCalculator` (FIFO) |
| Could sell shares before owning them | Replay is by date; an impossible history is refused with 409 |
| Creating the same holding twice | 409, with a hint to record a BUY |
| Editing quantity on a holding with several transactions broke its history | 409; edit the transactions instead |
| Date-range analytics ignored the dates | Implemented |
| The dashboard growth chart was made-up data | New `GET /v1/portfolio/analytics/user/history?startDate=` uses real daily closes |
| CAGR of thousands of percent for new holdings | Not annualised below one year |
| XIRR sometimes had no answer | Falls back to bisection when Newton-Raphson does not converge |
| Slow or missing prices froze pages | 5 second timeout; failures are never cached |
| Caches never expired | Caffeine with a lifetime per cache (`CacheConfig`), cleared only after the transaction commits |

Rules the ledger follows: BONUS adds shares at zero cost, SPLIT spreads the cost over more shares (its quantity is the shares *added*), charges count in invested value but not in the average price.

### Calculators
- SIP compounds monthly and matches the standard formula: ₹10,000 for 10 years at 12% gives ₹23,00,387.
- Retirement grows expenses with inflation *after* retirement too. Before, the money ran out early.
- SWP pays a final part-withdrawal and no longer calls a barely surviving plan "excellent".
- Impossible ages and allocations that do not total 100% return 400 instead of zeros.

### AI
- Model: `nvidia/nemotron-3-ultra-550b-a55b`, override with `NVIDIA_MODEL`. Answers took 6 to 35 seconds in testing.
- A failed call used to return an apology as if it were an answer, and used up quota. Now it is a 503 and the quota is returned.
- Repeating an unchanged portfolio analysis comes from the cache and is free. Changing a holding clears it.
- Yahoo fundamentals need a cookie and a "crumb" token, otherwise they return 401.

## Frontend fixes

### Buttons and controls that did nothing
| Where | Before | Now |
|---|---|---|
| Header | Search box and bell did nothing | Real stock search (Ctrl K); bell removed; avatar opens Settings |
| Dashboard chart | 1W to ALL changed nothing | Loads that period |
| Settings | Fake switches, theme and currency | Real name change and account management through Clerk |
| Retirement | "Talk to Advisor" | Removed |
| Loan | Monthly tab showed only part of the schedule | Every month, in pages |
| Reset buttons | Reset to different numbers from the starting ones | One `DEFAULTS` per calculator |
| Footer and sample portfolio on the landing page | `#` links, inactive buttons | Real pages; sign-in opens first when needed |
| "Docs" on the landing page | Went nowhere | "How it works" section |

Privacy, Terms and Company links were removed because the pages do not exist. **Write a privacy policy and terms before launching publicly.**

### Wrong numbers
- FD "Effective Yield" was total growth. It is now the effective yearly rate.
- RD's yearly breakdown did not match its own total.
- Results changed their labels when a slider moved after calculating. Labels now come from the inputs that were calculated.
- ₹0 was shown while figures were loading.

### Phones
- Every app page used to scroll sideways at 390px (45 to 316px too wide). None does now.
- Tables with `class="data-table stack"` turn into cards. Each cell needs `data-label`.
- Main controls are 44px tall, slider values 36px. Inputs use 16px text, because iOS zooms in on anything smaller.
- Dialogs open from the bottom; fixed bars use `--banner-height`; use `100dvh`, not `100vh`.

### Speed and dependencies
- Pages load on demand. The single 999 kB script is now split, and a page downloads only its own part.
- The landing image went from 581 kB to 69 kB (webp). The original PNG is still in `assets/`, unused.
- `npm audit`: 0 vulnerabilities, using updates within the existing version ranges.

### Where shared code lives
`lib/` (format, errors, charts, csv), `hooks/` (useCalculator, useAi, useSort, useToast), `components/calculators/` (page layout and slider), `demo/demoLedger.js` (the demo follows the same rules as the backend).

## Still open
- No Flyway: the schema comes from `ddl-auto: update`. Add migrations before real users depend on the data.
- Swagger UI is public.
- The AI limit is kept in memory: it resets on restart and is per server.
- History before a symbol's first available price is valued at cost, and those symbols are listed in the response.
- User emails are stored only if the Clerk session token has an `email` claim.

---

## AI feature ideas

Best value first. The first three fit the existing `AiController` and quota code.

1. **Ask your portfolio**: a chat that answers "why am I down this month?" from real holdings. Let the backend calculate and the model only explain.
2. **Type a transaction**: "bought 10 TCS at 3500 yesterday" fills in the form, and the user confirms before saving.
3. **Streaming answers**: text appears within a second or two instead of after 10 to 35 seconds. The biggest improvement for the least work.
4. **Import a contract note or broker CSV**: the model maps the columns, the user reviews, then it imports.
5. **Goal planner**: "₹50 lakh for a house in 8 years" picks the calculators, runs them and explains the plan.
6. **Tax helper**: finds losses that could offset gains before 31 March. Tax rules in code, the explanation by AI.
7. **Weekly summary email**: what moved and why.
8. **Watchlist news summary**: needs a news source.

Rule for all of them: never let the model do the arithmetic, and always show that it is not financial advice.

---

## Deployment: Render (backend) and Vercel (frontend)

The files below do **not** exist yet. Render and Vercel deploy what is pushed to GitHub, so commit first. The database stays on Neon.

### Files to add
| File | Why |
|---|---|
| `Dockerfile` | Render has no built-in Java, so it builds a container |
| `.dockerignore` | Keeps `.env`, `node_modules` and `target` out of the image |
| `frontend/vercel.json` | Without it, refreshing `/portfolio` gives a 404 |

```dockerfile
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/finance-platform-1.0.0.jar app.jar
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+UseSerialGC"
CMD ["java", "-jar", "app.jar"]
```

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

### 1. Backend on Render
1. New → Web Service → choose the repository. Language: **Docker**. Region: the one nearest your Neon database.
2. Health check path: `/api/actuator/health`.
3. Environment variables:

| Name | Value |
|---|---|
| `PORT` and `SERVER_PORT` | `10000` for both |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<neon-host>/<db>?sslmode=require` (must start with `jdbc:`) |
| `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | From Neon |
| `CLERK_JWK_SET_URI`, `CLERK_ISSUER_URI` | From Clerk |
| `NVIDIA_API_KEY` | Your key |
| `CORS_ALLOWED_ORIGINS` | Your Vercel address, without a slash at the end (after step 2) |

4. Deploy, then open `https://<name>.onrender.com/api/actuator/health`. It should say `UP`.

### 2. Frontend on Vercel
1. Add New → Project → the same repository. **Root Directory: `frontend`**. It detects Vite.
2. Environment variables: `VITE_API_URL` = `https://<name>.onrender.com/api/v1`, and `VITE_CLERK_PUBLISHABLE_KEY`.
3. Deploy, copy the address into `CORS_ALLOWED_ORIGINS` on Render, and let Render redeploy.

`VITE_` values are built into the page and visible to everyone: never put a secret there. Changing one needs a redeploy.

### 3. Check it
Try the demo, run a calculator (proves CORS), sign in, add a holding, refresh on `/portfolio`, run one AI analysis.

### Good to know
- **Render's free plan sleeps after 15 minutes without traffic** and takes about a minute to wake, longer for Spring Boot on its small CPU. The 15-minute price refresh stops while it sleeps. Paid plans, from $7 a month, stay awake.
- The free plan has 512 MB of memory. If the service restarts with an out-of-memory error, lower `MaxRAMPercentage`.
- **Clerk**: development keys work on a `vercel.app` address for testing. Production keys need a domain you own, and your own Google sign-in credentials. After switching, change the Clerk values on both Render and Vercel.

| Problem | Likely cause |
|---|---|
| CORS error in the browser | `CORS_ALLOWED_ORIGINS` does not match exactly |
| Every request is 401 | Clerk values on Render belong to a different Clerk instance from the frontend key |
| Render finds no open port | `SERVER_PORT` is missing |
| `Driver claims to not accept jdbcUrl` | The URL starts with `postgresql://` instead of `jdbc:postgresql://` |

Sources: [Render FAQ](https://render.com/docs/faq), [Render Java](https://render.com/hosting/java), [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [Clerk production](https://clerk.com/docs/guides/development/deployment/production)
