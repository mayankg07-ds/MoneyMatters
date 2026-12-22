# MoneyMatters — Complete Codebase Summary (as of 2026-12-23)

> The authoritative, detailed handoff snapshot of the repository. It supersedes the **2026-12-21** snapshot (now in `archive/`) after a **full fix pass**: holdings are now derived from transactions, real portfolio history, correct calculator maths, proper error codes, no dead buttons, and a phone-ready frontend. The reason behind each fix, the lessons, AI ideas and the deployment guide are in [`docs/FIXES_AND_LEARNINGS.md`](../FIXES_AND_LEARNINGS.md).

---

## 0. What changed since the 2026-12-21 summary

| Area | Change |
| ---- | ------ |
| Portfolio | Holdings are rebuilt by replaying transactions (`PortfolioLedgerService`, `LedgerCalculator`). Deleting a transaction reverses it; an impossible history is a 409. Date-range analytics works. New `GET /analytics/user/history` feeds the dashboard chart with real closes. |
| Errors | Typed exceptions (400 / 404 / 409 / 503) mapped in `GlobalExceptionHandler`; a 500 reveals nothing internal. |
| Security | Only `/actuator/health` is exposed; `env`, `heapdump` and `shutdown` are gone. |
| Caching | Caffeine with a lifetime per cache, evicted only after the transaction commits. |
| Users | `insertIfAbsent` removes the race on a new user's first requests. |
| AI | Default model `nvidia/nemotron-3-ultra-550b-a55b`. A failure is a 503 and gives the quota back; cached answers are free. |
| Calculators | SIP compounds monthly, retirement inflates expenses after retirement, SWP pays the last part-withdrawal; browser-side fallback maths removed; FD and RD figures corrected. |
| Frontend | Dead controls fixed or removed, real Settings, lazy-loaded pages, shared calculator layout, phone layout on every page, smaller landing image, 0 known npm vulnerabilities. |
| Tests | 154, always on a private H2 database (`TestDatabaseConfig`). |

---

## 0a. Demo mode, slate redesign, favicon (2026-12-21) and Markets hub + Watchlist (2026-12-19)

The 2026-12-21 details are in the archived summary. Demo mode is described in §7.

### Markets hub + Watchlist (2026-12-19)

Commits before that (`3e68eee`, `8d7f8b0`, `9f2f602`, `7ac8c39`) were housekeeping: summary docs moved into `docs/codebase-summaries/` with a dated naming rule + archive. The feature work below landed in `ed2c13c`.

### New backend modules
| Module | Files | What it does |
| ------ | ----- | ------------ |
| `market/` | `MarketController`, `MarketSearchService`, `dto/StockSearchResult` | Read-only stock search + symbol resolution via Yahoo Finance's public search API (no key). Filters to NSE/BSE + NASDAQ/NYSE/AMEX stocks & ETFs; maps each hit to both a TradingView symbol and a Yahoo symbol. |
| `watchlist/` | `WatchlistController`, `WatchlistService`, `WatchlistRepository`, `entity/WatchlistItem`, `dto/WatchlistAddRequest`, `dto/WatchlistItemResponse` | Per-user watchlist (max 30). Symbols are verified server-side via `MarketSearchService.resolve`; list endpoint fetches live quotes in parallel. |

### New frontend pieces
- **Pages:** `pages/Markets.jsx` (`/markets`), `pages/StockDetail.jsx` (`/markets/stock/:symbol`)
- **Components:** `components/markets/` — `TradingViewWidget`, `StockSearch` (debounced, abortable typeahead), `WatchlistCard`, `StockActions` (watchlist toggle + "Add to Portfolio"), `marketConfig.js` (widget configs + symbol helpers), `Markets.css`
- **Hook:** `hooks/useTradingViewWidget.js` — injects TradingView's embed `<script>` into a ref, remounts on config change
- **Landing helper:** `components/landing/useAuthNav.js` — `goTo(path)` navigates if signed in, else opens Clerk's sign-in/up modal with `forceRedirectUrl = path`; plus `scrollToSection(id)`
- **API:** `marketApi` (`search`, `resolve`) and `watchlistApi` (`list`, `add`, `remove`) in `services/api.js`

### Modified files
- `App.jsx` — `/markets` + `/markets/stock/:symbol` routes; `/` now renders the landing page (`Login.jsx`) and `AppLayout` renders nothing on `/`
- `Sidebar.jsx` — "Markets" nav item (CandlestickChart icon); brand logo links to `/` (home)
- `Header.jsx`, `Dashboard.jsx`, `Settings.jsx` — show the real Clerk user (name, initials/avatar, email, phone) instead of hard-coded "Alex Morgan"
- `Login.jsx` — no longer auto-redirects signed-in users; per-button `forceRedirectUrl`; signed-in users get a "Go to Dashboard" button + `UserButton`
- Landing sections — CTAs wired to real routes via `useAuthNav`; calculator cards link to their calculator; "Analytics" nav link replaced by "Markets"; fabricated stats (12,000+ users, ₹847 Cr tracked, 99.8% accuracy) replaced with product facts (9 calculators, ₹0, 15-min NSE/BSE refresh, XIRR)
- `Portfolio.jsx` — accepts `location.state.prefill` (from Markets "Add to Portfolio") to open the Add Holding modal pre-filled, then clears history state
- `CacheConfig.java` — adds `marketSearch` and `marketResolve` caches

---

## 0b. Earlier timeline (2026-04-04 → 2026-04-24)

The 2026-04-04 summary froze the codebase at commit `020dedd`. Between then and 2026-04-24 the repository received five major feature waves and one large infrastructure pass. In commit order (newest first):

| Commit   | Date       | Headline change                                                                                          |
| -------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| `ebc6d35` | 2026-04-21 | Merge branch `master` into `main` — conflict resolution across `application.yml` after the parallel PRs  |
| `8b4cbc8` | 2026-04-21 | **NVIDIA Nemotron AI advisor** — new `ai/` module, Explain-on-every-calculator, Portfolio Analyser card   |
| `eccf982` | 2026-04-20 | `CLAUDE.md` documentation update covering the Clerk auth feature                                          |
| `3998741` | 2026-04-19 | **Clerk JWT authentication on the backend** — Spring Security OAuth2 Resource Server + config hardening  |
| `50e7b87` | 2026-04-19 | Same feature committed earlier in the day (duplicate due to branching); kept as history                   |
| `cf5261b` | 2026-04-17 | **Clerk auth migration completion on the frontend** — `<SignIn />` / `<SignUp />`, JWT axios interceptor |
| `3cd9f6c` | 2026-04-17 | Project context guides (`MoneyMatters_Codebase_Analysis.md`, CLAUDE.md polish) + `main.jsx` Clerk wiring |
| `63e0719` | 2026-04-06 | **Clerk auth integration start** + portfolio stock autocomplete (NSE/BSE nifty500 lookup)                 |
| plus      | 2026-04-21 | `run-backend.ps1` (PowerShell `.env` loader), `SPRING_DATASOURCE_*` fallbacks in `application.yml`, full README rewrite with screenshots in `docs/screenshots/` |

Nothing from the earlier summary has been removed; everything below describes the current state, not a diff.

---

## 1. What MoneyMatters is

A **full-stack Indian personal finance platform** that combines four product pillars:

1. **10 financial calculators** (SIP step-up, Retirement Planner, Loan EMI + Prepayment, Loan Comparison, Asset Allocation Rebalancer, Cashflow Planner, SWP, FD, RD, PPF) — mix of stateless Spring endpoints and client-side computations, all with charted outputs.
2. **Live-priced stock portfolio tracker** — Yahoo Finance v8 chart API for prices and v10 `quoteSummary` for fundamentals, scheduled refresh on IST market hours, XIRR + CAGR analytics, full transaction ledger (BUY / SELL / DIVIDEND / BONUS / SPLIT), FIFO cost basis.
3. **AI advisor powered by NVIDIA Nemotron** — contextual explanations on every calculator result, plus a holistic portfolio analyser that consumes real fundamentals and returns a structured report with a health score, risks, and recommendations. Stateless follow-up channel.
4. **Markets hub + Watchlist** — live Indian & US market overview built from embedded TradingView widgets (overview, Sensex/S&P heatmap, news, quotes; per-stock chart, technicals, profile, financials), a Yahoo-backed stock search, and a persisted per-user watchlist with live quotes.

The project is structured as a monorepo: Spring Boot 3.2 backend (`src/`) and a React 19 / Vite frontend (`frontend/`), deployed independently.

---

## 2. Technology Stack (current)

| Layer              | Technology                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Backend framework  | Spring Boot 3.2.0, Java 17, Spring MVC, Spring Data JPA, Spring Cache, Spring Scheduling  |
| **Auth**           | **Spring Security OAuth2 Resource Server (JWT) validating against Clerk JWKS**            |
| Database           | **Neon PostgreSQL** — credentials via env vars; H2 only in tests             |
| Financial math     | `BigDecimal` with `RoundingMode.HALF_UP`, Apache Commons Math 3.6.1, XIRR by Newton-Raphson with bisection fallback |
| Market data        | Yahoo Finance **v8 chart API** (price), **v10 quoteSummary API** (fundamentals), **v1 search API** (Markets search) |
| Market widgets     | **TradingView free embed widgets** (script-injected iframes; BSE symbols only — no NSE in embeds) |
| **AI**             | **NVIDIA NIM (Nemotron chat completions endpoint, OpenAI-compatible)**                    |
| HTTP client        | Java 17 built-in `java.net.http.HttpClient` (used by both Yahoo and Nemotron services)    |
| Caching            | `@Cacheable` + Caffeine (7 caches with lifetimes, see §9)                             |
| Rate limiting      | Custom in-memory sliding-window limiter (per-user, 1-hour window)                         |
| API docs           | Swagger / OpenAPI via `springdoc-openapi-starter-webmvc-ui` at `/api/swagger-ui/index.html`|
| Frontend framework | React 19, Vite 7, React Router 7, Chart.js 4, Axios                                       |
| **Frontend auth**  | **`@clerk/react` — `<SignIn />`, `<SignUp />`, `useAuth()`, `getToken()`**          |
| UI                 | Light "slate" theme (navy/slate/grey/mist/white CSS tokens), Tailwind utility classes, Radix UI Dialog, Lucide React, Motion |
| **Demo / tour**    | **Custom Axios adapter sandbox (`frontend/src/demo/`) + driver.js guided tour**          |
| Build              | Maven (backend), npm / Vite (frontend)                                                    |
| DX                 | `run-backend.ps1` — loads `.env` into the PowerShell process env, then runs Maven         |

---

## 3. Top-Level Repository Layout

```
FinProject/
├── src/main/java/com/moneymatters/   Backend source (see §4)
│   ├── MoneyMattersApplication.java   @SpringBootApplication + @EnableCaching + @EnableScheduling
│   ├── ai/                            NVIDIA Nemotron AI advisor module  (NEW)
│   ├── calculators/                   Stateless calculator endpoints
│   ├── common/                        ApiResponse<T>, SecurityConfig, WebConfig, CacheConfig, GlobalExceptionHandler
│   ├── market/                        (NEW) Yahoo-backed stock search + symbol resolve
│   ├── portfolio/                     Stateful holdings / transactions / analytics / prices
│   ├── user/                          User entity + UserService (Clerk-provisioned)
│   └── watchlist/                     (NEW) Per-user watchlist (JPA) with live quotes
├── src/main/resources/
│   ├── application.yml                Spring config (security.oauth2, caches, datasource, nvidia, ai.rate-limit)
│   └── application-dev.yml            (NEW, currently empty) placeholder for the `dev` profile
├── src/test/                          JUnit + Spring MockMvc tests (mock-JWT for secured endpoints)
│   └── resources/market/              (NEW) yahoo-search-sample.json fixture for parser tests
├── frontend/                          React 19 + Vite app (see §7)
├── docs/
│   ├── PORTFOLIO_API_DOCUMENTATION.md
│   ├── FIXES_AND_LEARNINGS.md         (NEW) Fixes, lessons, AI ideas, deployment guide
│   ├── codebase-summaries/            Dated summaries (this file) + archive/ — see README.md there
│   └── screenshots/                   heropage.png, dashboard.png, ai-feature.png (used by README)
├── logs/                              `logs/moneymatters.log` (rolling, 10MB × 30)
├── design/                            16 Figma-exported screen mockups
├── ind_nifty500list.csv               NSE 500 list (source for autocomplete JSON)
├── .env.example                       DB + Clerk + NVIDIA env-var template
├── run-backend.ps1                    (NEW) Loads .env into PowerShell, runs `mvn spring-boot:run`
├── Dockerfile, .dockerignore          (NEW) Backend image for Render; frontend/vercel.json is for Vercel
├── pom.xml                            Maven config (includes spring-boot-starter-oauth2-resource-server, spring-security-test)
├── CLAUDE.md                          Contributor / AI-assistant guide for this repo
├── README.md                          (REWRITTEN) Recruiter-facing project README with screenshots
├── INDIAN_STOCK_SYMBOLS.md            NSE/BSE → Yahoo symbol mapping reference
├── PERFORMANCE_OPTIMIZATIONS.md       Index / cache design notes
├── PORTFOLIO_API_DOCUMENTATION.md     50+ portfolio endpoints reference
└── WEEK1…WEEK5_LEARNINGS.md           Dev journals
```

---

## 4. Backend Architecture — `com.moneymatters`

```
com.moneymatters
├── MoneyMattersApplication          @SpringBootApplication, @EnableCaching, @EnableScheduling,
│                                    @EnableConfigurationProperties({NvidiaProperties, AiRateLimitProperties})
│
├── common/
│   ├── config/
│   │   ├── SecurityConfig          (NEW) OAuth2 Resource Server with Clerk JWKS; stateless sessions
│   │   ├── WebConfig                CORS — allowed origins from CORS_ALLOWED_ORIGINS env var
│   │   └── CacheConfig              Caffeine caches with a lifetime each, transaction-aware (see §9)
│   ├── dto/
│   │   └── ApiResponse<T>           Uniform { success, data, message, timestamp }
│   └── exception/
│       ├── NotFoundException (404), BusinessRuleException (400), ConflictException (409)
│       └── GlobalExceptionHandler   @RestControllerAdvice: maps the above, bad input, generic 500,
│                                    RateLimitExceededException → 429 + Retry-After (NEW)
│
├── user/                            (NEW in Clerk migration)
│   ├── User                         JPA entity keyed by clerkUserId (String PK)
│   ├── UserRepository               Spring Data JPA
│   └── UserService                  ensureUserExists(clerkUserId, email) — race-free insert, backfills email
│
├── calculators/                     Unchanged structurally; 7 stateless endpoints
│   ├── service/
│   │   ├── FinancialMathService     FV, PV, EMI, Annuity FV, PVA, inflation adjustment (BigDecimal)
│   │   ├── SIPCalculatorServiceImpl
│   │   ├── RetirementPlannerServiceImpl
│   │   ├── LoanAnalyzerServiceImpl           (includes LoanComparison)
│   │   ├── AssetAllocationServiceImpl
│   │   ├── CashflowPlannerServiceImpl
│   │   └── SWPCalculatorServiceImpl
│   ├── dto/                          Request / Response pairs + ChartPoint
│   ├── util/
│   │   └── CalculationUtils          BigDecimal helpers (HALF_UP rounding)
│   └── controller/                   @PostMapping + @Valid
│
├── portfolio/                       Stateful; all endpoints now auth-protected
│   ├── entity/
│   │   ├── Holding                  clerkUserId (Java) ↔ user_id (DB column);
│   │   │                            composite index (clerkUserId, assetSymbol) + (assetType)
│   │   └── Transaction              composite index (clerkUserId, transactionDate),
│   │                                (holdingId), (transactionType)
│   ├── repository/
│   │   ├── HoldingRepository        findActiveHoldingsByClerkUserId, existsByClerkUserIdAndAssetSymbol
│   │   └── TransactionRepository    findBuyTransactionsForAsset (FIFO), date-range queries
│   ├── service/
│   │   ├── HoldingServiceImpl       CRUD + batch price refresh; quantity/price edits only while one BUY defines the holding
│   │   ├── TransactionServiceImpl   Validates and records; delegates the holding to the ledger service
│   │   ├── PortfolioLedgerService   (NEW) record / remove / rebuild a holding from its transactions (row lock)
│   │   ├── PortfolioAnalyticsServiceImpl
│   │   │                            @Cacheable(value="portfolioAnalytics", key="#userId");
│   │   │                            XIRR + CAGR + gainers/losers + asset-wise P&L + dividends + date range + history
│   │   ├── StockPriceService        Yahoo v8 chart; stockPrices + priceHistory caches; 5 s timeout, failures never cached
│   │   └── PriceUpdateService       @Scheduled every 15 min Mon-Fri 9:15–15:30 IST
│   ├── util/
│   │   ├── LedgerCalculator         (NEW) FIFO replay of BUY / SELL / BONUS / SPLIT / DIVIDEND
│   │   └── XIRRCalculator           Newton-Raphson, then bisection
│   └── controller/
│       ├── HoldingController           8 endpoints — identity comes from @AuthenticationPrincipal Jwt
│       ├── TransactionController       6 endpoints
│       ├── PortfolioAnalyticsController 3 endpoints
│       └── StockPriceController         4 endpoints
│
└── ai/                              (NEW — commit 8b4cbc8)
    ├── config/
    │   ├── NvidiaProperties         @ConfigurationProperties("nvidia"): apiKey, apiUrl, model,
    │   │                            maxTokens (1500 default), temperature (0.6 default)
    │   └── AiRateLimitProperties    @ConfigurationProperties("ai.rate-limit"): maxRequestsPerHour (10)
    ├── dto/
    │   ├── ExplainRequest           { type, inputs: Map, result: Map }
    │   ├── ExplainResponse          { explanation, remainingRequests }
    │   └── FollowupRequest          { topic, context, question } — stateless follow-up
    ├── exception/
    │   └── AiUnavailableException, RateLimitExceededException — custom RuntimeException with limit + retryAfterSeconds
    ├── service/
    │   ├── NemotronService          HttpClient → NVIDIA NIM /v1/chat/completions;
    │   │                            any failure becomes AiUnavailableException (HTTP 503)
    │   ├── MarketFundamentalsService @Cacheable("stockFundamentals"); Yahoo v10 quoteSummary with
    │   │                            modules = price, defaultKeyStatistics, financialData,
    │   │                            summaryDetail, assetProfile; returns PE, ROE, 50/200 DMA, beta,
    │   │                            revenue/earnings growth, analyst rating + target, dividend yield
    │   ├── AiRateLimiter            ConcurrentHashMap<userId, Deque<Instant>> sliding window
    │   ├── PromptBuilder            Owns every prompt: calculator system prompt, 10 per-type user
    │   │                            prompts, portfolio system prompt, portfolio user prompt (renders
    │   │                            the rich fundamentals card for each holding), follow-up system
    │   │                            prompts for CALCULATOR vs PORTFOLIO. Context truncated at 8000
    │   │                            chars.
    │   └── AiPortfolioAnalysisService
    │                                 @Cacheable(value="aiPortfolioAnalysis", key="#userId") —
    │                                 extracted into its own bean because Spring AOP does not
    │                                 intercept self-invocation. Null-soft on analytics failures
    │                                 (partial-failure fallback). Cached for 1 hour,
    │                                 evicted on mutation.
    └── controller/
        └── AiController            @RequestMapping("/v1/ai") — 4 endpoints, all rate-limited:
                                     POST /explain-calculator, POST /analyse-portfolio,
                                     POST /followup, GET /quota
│
├── market/                          (NEW — Markets hub)
│   ├── dto/
│   │   └── StockSearchResult        record { name, tradingViewSymbol, yahooSymbol, exchange, market, type }
│   ├── service/
│   │   └── MarketSearchService      Java HttpClient → Yahoo v1/finance/search (5s timeout, browser UA).
│   │                                search(q, limit)  @Cacheable("marketSearch", key=q.lower:limit)
│   │                                resolve(symbol)   @Cacheable("marketResolve", key=SYMBOL) — exact-match
│   │                                  lookup; retries "_" as "&"/"-" (M_M → M&M.NS, BAJAJ_AUTO → BAJAJ-AUTO)
│   │                                normalizeSymbol() — upper-case, NSE: → BSE:, regex-validated
│   │                                parseResults() — keeps NSE/BSE/NASDAQ/NYSE/AMEX EQUITY+ETF only,
│   │                                  drops numeric BSE scrip codes, collapses NSE+BSE dupes (prefers .NS),
│   │                                  India results first then US. Failures throw MarketSearchException
│   │                                  (so they are never cached).
│   └── controller/
│       └── MarketController         @RequestMapping("/v1/market"):
│                                     GET /search?q=&limit=  (q 1–50 chars, limit clamped 1–20;
│                                       upstream failure → 200 with success=false)
│                                     GET /resolve?symbol=   (400 invalid, 404 unknown, 503 upstream down)
│
└── watchlist/                       (NEW)
    ├── entity/
    │   └── WatchlistItem            table watchlist_items; clerkUserId ↔ user_id; tradingViewSymbol,
    │                                yahooSymbol, name, exchange, market, assetType, addedAt.
    │                                Unique (user_id, trading_view_symbol); index on user_id
    ├── repository/
    │   └── WatchlistRepository      findByClerkUserIdOrderByAddedAtDescIdDesc, findByClerkUserIdAndTradingViewSymbol,
    │                                countByClerkUserId, deleteByClerkUserIdAndTradingViewSymbol
    ├── dto/
    │   ├── WatchlistAddRequest      { symbol } (@Valid)
    │   └── WatchlistItemResponse    item fields + nullable price / change / changePercent
    ├── service/
    │   └── WatchlistService         MAX_ITEMS = 30.
    │                                list(): quotes fetched in parallel on an 8-thread daemon pool via
    │                                  StockPriceService.getStockDetails; 5s per-quote timeout; failed
    │                                  quote → null price fields (never fails the list)
    │                                add(): idempotent; resolves symbol server-side (client can't spoof
    │                                  name/yahoo symbol); dedupes bare tickers; unique-constraint race
    │                                  handled by re-reading the winner. Deliberately not @Transactional.
    │                                remove(): idempotent
    └── controller/
        └── WatchlistController      @RequestMapping("/v1/watchlist"), identity from JWT:
                                      GET ?quotes=true|false, POST {symbol} (201 created / 200 existing /
                                      400 invalid|full / 503 lookup down), DELETE ?symbol=
                                      POST calls userService.ensureUserExists
```

---

## 5. Authentication — Clerk + Spring Security OAuth2

This replaced the previous hard-coded-`userId` system entirely.

### Frontend side
- `@clerk/react` is wired in `frontend/src/main.jsx` with `VITE_CLERK_PUBLISHABLE_KEY`.
- **`Login.jsx` is the landing page** and opens Clerk sign-in/up as a modal.
- **`Register.jsx` renders `<SignUp />`** — same.
- **`App.jsx`** guards app routes with `ProtectedRoute`, which uses Clerk's `useAuth()`.
- **`services/setupAxiosInterceptor.js`** — a React hook that calls `getToken()` from Clerk and attaches `Authorization: Bearer <jwt>` to every outbound Axios request. Attached in `useLayoutEffect` from `AppLayout`, so it is ready before any page sends a request.

### Backend side
- **`SecurityConfig`** (`common/config/SecurityConfig.java`) configures `oauth2ResourceServer().jwt()` with the Clerk JWKS URI (`CLERK_JWK_SET_URI`) and issuer URI (`CLERK_ISSUER_URI`). Sessions are stateless; all routes except `/actuator/health/**`, `/v3/api-docs/**`, `/swagger-ui/**` and **`POST /v1/calculators/**`** (public since 2026-12-21, for demo mode) require a valid JWT.
- **Identity in controllers**: every controller injects `@AuthenticationPrincipal Jwt jwt` and reads `jwt.getSubject()` (Clerk user id). No `userId` path param anywhere.
- **`UserService.ensureUserExists(clerkUserId, email)`** is called on mutation endpoints to auto-provision a row in the `users` table.
- **Entity mapping**: `Holding` and `Transaction` store the field `clerkUserId` (Java) mapped to DB column `user_id` via `@Column(name = "user_id")`. Repository methods are named `*ByClerkUserId*` (e.g. `findActiveHoldingsByClerkUserId`).
- **Env vars**:
  ```
  CLERK_JWK_SET_URI=https://<your-clerk-domain>/.well-known/jwks.json
  CLERK_ISSUER_URI=https://<your-clerk-domain>
  CORS_ALLOWED_ORIGINS=http://localhost:5173
  ```
- **Tests**: integration tests use `SecurityMockMvcRequestPostProcessors.jwt()` from `spring-security-test` to inject a mock JWT — no real JWKS network hop required. Unit service tests pass a `TEST_USER` string constant.

---

## 6. AI Advisor — NVIDIA Nemotron Integration (ai/ module)

### What it does
1. **Explain a calculator result** — every calculator's result screen has an *Explain this result with AI* button. It POSTs `{ type, inputs, result }` to `/v1/ai/explain-calculator`. The backend builds a system + user prompt specific to that calculator type and sends it to Nemotron. The response includes the explanation and four scoped suggested follow-ups (rendered as pills in the UI).
2. **Analyse my portfolio** — the Portfolio page shows a collapsible "AI Portfolio Analysis" card. Clicking *Analyse my portfolio* POSTs to `/v1/ai/analyse-portfolio`. The backend pulls the user's active holdings, enriches each with live Yahoo fundamentals (PE, ROE, 50/200 DMA, beta, analyst rating, analyst target, dividend yield, revenue/earnings growth), fetches the user's cached portfolio analytics (XIRR, CAGR, realized/unrealized split, sector allocation), and asks Nemotron for a structured report (health score, performers, risks, sector concentration, return context vs Nifty50, 3 actionable recommendations).
3. **Follow-up** — after either of the above, the user can pick a suggested question or type a custom one. The frontend calls `/v1/ai/followup` with `{ topic, context, question }` — `topic` is `CALCULATOR` or `PORTFOLIO`, `context` is the prior analysis text (truncated), `question` is the user's query. Stateless; no conversation thread is persisted server-side.

### Endpoints
| Method | Path                             | Purpose                                   | Auth | Rate-limited |
| ------ | -------------------------------- | ----------------------------------------- | ---- | ------------ |
| POST   | `/api/v1/ai/explain-calculator`  | Calculator explainer + follow-up pills    | ✅    | ✅            |
| POST   | `/api/v1/ai/analyse-portfolio`   | Full portfolio analysis with fundamentals | ✅    | ✅            |
| POST   | `/api/v1/ai/followup`            | Stateless follow-up Q/A                   | ✅    | ✅            |
| GET    | `/api/v1/ai/quota`               | Remaining requests in current 1-hour bucket | ✅  | ❌            |

### Key design decisions
- **A failure never looks like an answer.** `NemotronService.chat()` throws `AiUnavailableException` on timeouts, HTTP errors or a missing key. The client gets a 503 with a clear message, and the request is given back to the user's quota.
- **Per-symbol partial failure for fundamentals.** `AiPortfolioAnalysisService.analyse()` catches per-symbol exceptions from `MarketFundamentalsService.getFundamentals(yahooSymbol)` and substitutes an empty `Map.of()` so a single stale or delisted ticker doesn't block the whole report.
- **Null-safe analytics.** If `PortfolioAnalyticsServiceImpl.getPortfolioAnalytics()` throws, the prompt is still built with a "(Analytics unavailable)" marker so the LLM can still produce output from holdings alone.
- **Cache the LLM response, not the prompt.** `@Cacheable("aiPortfolioAnalysis", key="#userId")` on `analyse()` prevents burning rate-limited requests when the user re-opens the Portfolio page. The cache is evicted on any holding or transaction mutation (same eviction path used by `portfolioAnalytics`).
- **Self-invocation trap avoided.** The cached method lives on a separate `@Service` (`AiPortfolioAnalysisService`) so Spring's AOP proxy actually intercepts the call — calling a `@Cacheable` method from another method in the same bean bypasses the proxy entirely.
- **Rate limiter at service boundary.** `AiRateLimiter.checkAndConsume(userId)` uses a `ConcurrentHashMap<userId, Deque<Instant>>` and prunes entries older than 1 hour on each call. Exceeding the 10/hr budget throws `RateLimitExceededException`, translated to HTTP `429` with a `Retry-After` header by `GlobalExceptionHandler`.
- **Prompts centralised.** All calculator / portfolio / follow-up templates live in `PromptBuilder`. The portfolio user prompt renders a per-holding card with company name, sector, quantity, avg buy, current price, 52-week H/L, 50/200 DMA, PE, P/B, ROE, D/E, revenue growth, earnings growth, beta, analyst rating, analyst target price, and dividend yield.
- **Context truncation.** Follow-up context is truncated to 8000 characters before being sent to the LLM to stay inside the token budget.

### Env vars
```
NVIDIA_API_KEY=nvapi-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
NVIDIA_API_URL=https://integrate.api.nvidia.com/v1/chat/completions   # default
NVIDIA_MODEL=nvidia/nemotron-3-ultra-550b-a55b                        # default
NVIDIA_MAX_TOKENS=1500                                                # default
NVIDIA_TEMPERATURE=0.6                                                # default
AI_MAX_REQUESTS_PER_HOUR=10                                           # default
```

### Frontend touchpoints
- `components/ai/ExplainButton.jsx` (every calculator) and `PortfolioAnalyser.jsx` (Portfolio page, `#ai-analysis`) share `hooks/useAi.js` for requests, quota and errors, and `AiAnswer.jsx` for the Markdown answer, suggested questions and the "not financial advice" note.
- `frontend/src/services/api.js` → `aiApi = { explainCalculator, analysePortfolio, followup, quota }`.
- `ExplainButton` is on all 9 calculator pages. Loan Comparison exists only as an endpoint.

---

## 7. Frontend Application (React 19 / Vite)

### Routing — `App.jsx`
Pages are lazy-loaded from the `PAGES` map. All app routes are guarded by `ProtectedRoute` (Clerk `useAuth()`, **or** `isDemo()` for demo visitors) and wrapped in `AppLayout`, which calls `useAxiosInterceptor()` once so every Axios request carries the Clerk JWT. In demo mode `AppLayout` also renders `<DemoBanner />` and drives the tour.

| Route                          | Page                  | Status                                          |
| ------------------------------ | --------------------- | ----------------------------------------------- |
| `/`, `/login`                  | Login.jsx             | Public landing page; Clerk sign-in/up modals; signed-in users see "Go to Dashboard" (no auto-redirect); hero **"Try Live Demo"** enters demo mode |
| `/register`                    | Register.jsx          | Clerk `<SignUp />`                              |
| `/dashboard`                   | Dashboard.jsx         | KPI cards, real performance history (1W to ALL), top-5 holdings; greets the Clerk user by first name |
| `/portfolio`                   | Portfolio.jsx         | Holdings CRUD + stock autocomplete + **AI Portfolio Analyser card**; opens pre-filled Add modal when navigated with `state.prefill` |
| `/markets`                     | Markets.jsx           | **(NEW)** Watchlist card + TradingView Market Overview, Sensex/S&P 500 heatmap (toggle), Top Stories, Market Quotes |
| `/markets/stock/:symbol`       | StockDetail.jsx       | **(NEW)** Symbol info, candle + baseline charts, technicals, company profile, financials; watchlist toggle + "Add to Portfolio" |
| `/analytics`                   | Analytics.jsx         | XIRR/CAGR, doughnut allocation, asset-wise P&L, CSV |
| `/transactions`                | Transactions.jsx      | Sortable/filterable ledger, realised gain, CSV export|
| `/calculators`                 | CalculatorsHome       | Grid of 9 calculator tiles                     |
| `/calculators/sip`             | SIPCalculator         | + `<ExplainButton />`                          |
| `/calculators/retirement`      | RetirementPlanner     | + `<ExplainButton />`                          |
| `/calculators/loan`            | LoanCalculator        | + `<ExplainButton />`                          |
| `/calculators/asset-allocation`| AssetAllocation       | + `<ExplainButton />`                          |
| `/calculators/cashflow`        | CashflowPlanner       | + `<ExplainButton />`                          |
| `/calculators/swp`             | SWPCalculator         | + `<ExplainButton />`                          |
| `/calculators/fd`              | FDCalculator          | Frontend-only math + `<ExplainButton />`       |
| `/calculators/rd`              | RDCalculator          | Frontend-only math + `<ExplainButton />`       |
| `/calculators/ppf`             | PPFCalculator         | Frontend-only math + `<ExplainButton />`       |
| `/settings`                    | Settings.jsx          | Edit your name; password, email and devices through Clerk's account window |

### Services layer (`frontend/src/services/`)
- `api.js` — centralised Axios instance + grouped APIs:
  - `holdingApi` — holdings CRUD, summary, refresh-prices
  - `transactionApi` — transactions CRUD + date-range + FIFO
  - `analyticsApi` — analytics, date range, `getHistory(startDate)`
  - `stockPriceApi` — price + details
  - `aiApi` — `explainCalculator`, `analysePortfolio`, `followup`, `quota`
  - `marketApi` — `search(q, { limit, signal })`, `resolve(symbol)` **(NEW)**
  - `watchlistApi` — `list({ quotes })`, `add(symbol)`, `remove(symbol)` **(NEW)**
  - None of these take `userId` — identity comes from JWT.
  - In demo mode the instance adapter is swapped for `demo/demoAdapter.js` (calculators still hit the real backend).
- `setupAxiosInterceptor.js` — React hook that attaches Clerk `getToken()` as Bearer on every request (skipped in demo mode).

### Portfolio autocomplete (commit 63e0719)
`Portfolio.jsx` uses `src/assets/nifty500.json` (3502 rows, built from `ind_nifty500list.csv`) to provide typeahead completion when adding a stock holding. Selecting a row fills in the asset symbol + exchange + name so users don't have to know the exact Yahoo-compatible ticker.

### Markets hub (NEW)
- **TradingView embeds** — `hooks/useTradingViewWidget.js` writes a container div + TradingView's `embed-widget-<name>.js` `<script>` (JSON config as body) into a ref and clears it on unmount; `TradingViewWidget.jsx` is a memoised card wrapper around it.
- **`marketConfig.js`** — all widget configs (light theme, navy accent), curated India (30, BSE) and US (20) stock lists, `toTradingViewSymbol()` (`TCS.NS` / `NSE:TCS` → `BSE:TCS`, `&` → `_`), `stockPath()`.
- **NSE caveat** — TradingView free embeds don't serve NSE, so every Indian symbol on the TradingView side uses `BSE:`; the Yahoo symbol (`.NS`) is kept for quotes and the portfolio. Only the SENSEX heatmap renders for India.
- **`StockSearch.jsx`** — debounced typeahead calling `marketApi.search` with an `AbortController`; navigates to the stock page.
- **`WatchlistCard.jsx`** — lists the watchlist with live price/change, click-through to stock page, inline remove.
- **`StockActions.jsx`** — on the stock page: resolves the symbol, toggles watchlist membership, and "Add to Portfolio" navigates to `/portfolio` with `state.prefill` (name, Yahoo symbol, exchange).

### Landing page (`/`)
- `components/landing/useAuthNav.js` — `goTo(path, { signUp })`: navigates when signed in, otherwise opens Clerk's sign-in/sign-up modal with `forceRedirectUrl` = `path`. Used by hero, calculator cards, final CTA and navbar "Markets" link.
- Stats show product facts only (9 calculators, ₹0 cost, 15-min NSE/BSE refresh, XIRR) — the earlier fabricated user/AUM/accuracy numbers were removed.
- Hero: signed-out → **"▶ Try Live Demo"** (`enterDemo()` + navigate to `/dashboard`, tour auto-starts); signed-in → "◎ Open My Dashboard".

### Demo mode (`frontend/src/demo/`)
"Try Live Demo" opens the app without sign-in on seeded data kept in `sessionStorage`: `demoMode.js` (flag, `useAppUser()`), `demoData.js` (seed), `demoLedger.js` (same transaction rules as the backend), `demoAdapter.js` (Axios adapter; calculators still use the real backend), `demoTour.js` (10-step driver.js tour), `DemoBanner.jsx`. Rule of thumb: any new portfolio/market/watchlist endpoint needs a matching route in `demoAdapter.js`, and any change to the selectors listed in `demoTour.js` must be mirrored there.

### UI / component inventory
- `Header.jsx` (stock search with Ctrl K, avatar opens Settings), `Sidebar.jsx`, `Toast.jsx`, `Modal`, `Pagination`, `Sortable`, `Markdown`, `PerformanceChart`, `AssetFields`
- `components/calculators/` — `CalculatorPage` (layout, buttons, empty state) and `SliderField` (slider plus typed value)
- `hooks/` — `useCalculator` (the server is the only source of results), `useAi`, `useSort`, `useToast`
- `lib/` — `format`, `errors`, `csv`, `charts` (Chart.js registration and defaults: every chart must import it)
- **Phones** — `.data-table.stack` turns tables into cards (cells need `data-label`); responsive rules sit at the end of `index.css`
- `components/landing/*` (navbar, hero, stats, calculators, final CTA, `useAuthNav`), plus 16 Figma-exported mocks under `design/`
- `components/ai/ExplainButton.jsx` and `components/ai/PortfolioAnalyser.jsx`
- **`components/markets/*`** (NEW) — see above
- **`demo/*`** (NEW) — `DemoBanner`, adapter, seed data, tour
- Theme: light slate CSS variables in `index.css` ; `Sidebar.css` and `Landing.css` (`.land-dark`) re-scope tokens for navy surfaces. Favicon: `public/favicon.svg`.

---

## 8. Backend Endpoints — Full Current Inventory

All responses are wrapped in `ApiResponse<T>` = `{ success, data, message, timestamp }`.

### Calculators (`/api/v1/calculators/...`, stateless POSTs, **public — no JWT required**)
| Path                                    | Output                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `POST /sip-stepup/calculate`            | totalInvested, maturityValue, wealthGained, yearlyBreakdown, maturityCurve  |
| `POST /retirement/plan`                 | requiredCorpus, corpusShortfall, recommendedMonthlySIP, pre/post projections|
| `POST /loan/analyze`                    | EMI, amortization schedule, prepayment impact (REDUCE_TENURE / REDUCE_EMI)  |
| `POST /loan/compare`                    | Multi-option comparison + lowest-total-interest winner                      |
| `POST /asset-allocation/rebalance`      | Per-asset drift, BUY/SELL/HOLD amounts, balance flag                        |
| `POST /cashflow/project`                | Year-by-year projection, savings rate, cumulative savings                   |
| `POST /swp/calculate`                   | Monthly corpus depletion + sustainability flag + safe-withdrawal rate       |

FD / RD / PPF are frontend-only.

### Portfolio (`/api/v1/portfolio/...`, JWT required)
- **Holdings** (`/holdings`): `POST`, `PUT /{id}`, `DELETE /{id}`, `GET /{id}`, `GET /user`, `GET /user/summary`, `POST /{id}/refresh-price`, `POST /user/refresh-prices`
- **Transactions** (`/transactions`): `POST`, `GET /user`, `GET /user/symbol/{symbol}`, `GET /user/date-range`, `GET /user/symbol/{symbol}/fifo`, `DELETE /{id}`
- **Analytics** (`/analytics`): `GET /user`, `GET /user/date-range`, `GET /user/history?startDate=` (daily invested and market value)
- **Prices** (`/prices`): `GET /current/{symbol}`, `GET /details/{symbol}`, `POST /update/holding/{id}`, `POST /update/user`

### AI (`/api/v1/ai/...`, JWT required, rate-limited 10/hr per user)
- `POST /explain-calculator`, `POST /analyse-portfolio`, `POST /followup`, `GET /quota`

### Market (`/api/v1/market/...`, JWT required, read-only) — NEW
- `GET /search?q=&limit=` — Indian + US stocks/ETFs, India first
- `GET /resolve?symbol=` — exact match for `BSE:M_M`, `NSE:TCS`, `NASDAQ:AAPL` or bare `AAPL`

### Watchlist (`/api/v1/watchlist`, JWT required) — NEW
- `GET ?quotes=true|false`, `POST { symbol }`, `DELETE ?symbol=` — max 30 per user, idempotent add/remove

### Ops
- `/api/actuator/health`, `/api/swagger-ui/index.html`, `/api/v3/api-docs` — public. No other actuator endpoint is exposed.

### Error codes
400 bad input or broken rule · 401 no valid token · 404 missing, or belongs to someone else · 409 conflicts with existing data · 429 AI limit · 503 AI unavailable

---

## 9. Caching, Scheduling, Rate-Limiting

### Spring caches (`CacheConfig`, Caffeine, transaction-aware)
| Cache | Key | Lifetime | Also cleared |
| ----- | --- | -------- | ------------ |
| `stockPrices` | symbol | 5 min | on refresh |
| `priceHistory` | symbol + start date | 6 h | |
| `stockFundamentals` | Yahoo symbol | 6 h | |
| `portfolioAnalytics` | `userId` | 1 h | on any holding or transaction change |
| `aiPortfolioAnalysis` | `userId` | 1 h | on any holding or transaction change |
| `marketSearch` | query + limit | 1 h | |
| `marketResolve` | symbol | 24 h | |

Nulls and failures are never cached.

### Scheduled jobs
- `PriceUpdateService.scheduledPriceUpdate()` — every 15 minutes, Monday to Friday, 9:15 to 15:30 IST. One user failing does not stop the others.

### Rate limiting
- `AiRateLimiter`: per-user 1-hour sliding window, 10 req/hr (configurable). Pruned lazily on each call. No Redis — in-memory only.
- Exceeding → `RateLimitExceededException` → HTTP 429 + `Retry-After` (sec) header.

---

## 10. Configuration & Environment (current)

### `src/main/resources/application.yml` (key blocks)
```yaml
spring:
  security.oauth2.resourceserver.jwt:
    jwk-set-uri: ${CLERK_JWK_SET_URI:https://classic-quail-60.clerk.accounts.dev/.well-known/jwks.json}
    issuer-uri: ${CLERK_ISSUER_URI:https://classic-quail-60.clerk.accounts.dev}

  datasource:
    url: ${SPRING_DATASOURCE_URL:${DATABASE_URL:jdbc:postgresql://localhost:5432/moneymatters}}
    username: ${SPRING_DATASOURCE_USERNAME:${DATABASE_USERNAME:postgres}}
    password: ${SPRING_DATASOURCE_PASSWORD:${DATABASE_PASSWORD:}}

  jpa:
    open-in-view: false
    hibernate.ddl-auto: update
    properties.hibernate: { batch_size: 10, order_inserts: true, order_updates: true }

app.cors.allowed-origins: ${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://localhost:3000}

nvidia:
  api-key: ${NVIDIA_API_KEY:}
  api-url: ${NVIDIA_API_URL:https://integrate.api.nvidia.com/v1/chat/completions}
  model: ${NVIDIA_MODEL:nvidia/nemotron-3-ultra-550b-a55b}
  max-tokens: ${NVIDIA_MAX_TOKENS:1500}
  temperature: ${NVIDIA_TEMPERATURE:0.6}

ai.rate-limit.max-requests-per-hour: ${AI_MAX_REQUESTS_PER_HOUR:10}

management.endpoints.web.exposure.include: health

server.port: 8082                 # override with SERVER_PORT
server.servlet.context-path: /api
```

### `.env` (gitignored; keys only)
```
SPRING_DATASOURCE_URL / SPRING_DATASOURCE_USERNAME / SPRING_DATASOURCE_PASSWORD
DATABASE_URL / DATABASE_USERNAME / DATABASE_PASSWORD    (fallback pair)
CLERK_JWK_SET_URI / CLERK_ISSUER_URI
CORS_ALLOWED_ORIGINS
NVIDIA_API_KEY / NVIDIA_API_URL / NVIDIA_MODEL / NVIDIA_MAX_TOKENS / NVIDIA_TEMPERATURE
AI_MAX_REQUESTS_PER_HOUR
```

### Frontend `.env`
```
VITE_API_URL=http://localhost:8082/api/v1
VITE_CLERK_PUBLISHABLE_KEY=pk_test_xxxxxxxxxxxxx
```

### Running locally
- **macOS / Linux**: `set -a && source .env && set +a && mvn spring-boot:run`
- **Windows / PowerShell**: `.\run-backend.ps1` (loads every `KEY=VALUE` line from `.env` into the process env, then runs Maven — solves the issue where PowerShell does not source `.env` automatically, causing Hikari to fall back to `localhost:5432`).

---

## 11. Tests

| Layer                       | Test classes                                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Calculator unit tests       | `SIPCalculatorServiceTest`, `RetirementPlannerServiceTest`, `LoanAnalyzerServiceTest`, `SWPCalculatorServiceTest`, `CashflowPlannerServiceTest`, `AssetAllocationServiceTest`, `FinancialMathServiceTest`, `CalculationUtilsTest` |
| Portfolio unit tests        | `HoldingServiceTest`, `TransactionServiceTest`, `StockPriceServiceTest`, `XIRRCalculatorTest` — use a `TEST_USER` String constant                             |
| Integration tests           | `PortfolioIntegrationTest`, `CalculatorsIntegrationTest` — use `SecurityMockMvcRequestPostProcessors.jwt()` from `spring-security-test` to inject a mock JWT  |
| **Market (NEW)**            | `MarketSearchServiceTest` (filtering + India-first ordering, NSE-preferred dedupe, `&`/`-` mapping, numeric BSE code skip, US mapping, limit, resolve, normalisation, edge cases — against `src/test/resources/market/yahoo-search-sample.json`), `MarketControllerTest` (auth required, results, bad query, limit clamping, resolve, upstream failure) |
| **Watchlist (NEW)**         | `WatchlistServiceTest` (adds resolved symbol, idempotent add, bare-ticker dedupe, 30-item limit, bad symbols, list with/without quotes, remove), `WatchlistControllerTest` (auth required, add/list/remove, per-user isolation, bad input, lookup down → 503) |
| **Fixes (NEW)**             | `RegressionTest` (18, one per fixed behaviour), `LedgerCalculatorTest` (6) |
| **Safety (NEW)**            | `TestDatabaseConfig` forces a private H2 database and no AI key, whatever the environment says |
| Smoke                       | `AppTest`                                                                                                                                                       |

154 tests, all passing on 2026-12-23. Run with `mvn test` (all), `mvn test -Dtest=SIPCalculatorServiceTest`, or `mvn test -Dtest=SIPCalculatorServiceTest#testBasicSIPCalculation`.

---

## 12. Documentation (current)

| File                               | Purpose                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------ |
| `README.md`                        | **Rewritten** recruiter-facing README with ASCII architecture, module layouts, tech-stack table, engineering decisions, screenshots, condensed + detailed API reference, known gaps. Embeds `docs/screenshots/heropage.png`, `dashboard.png`, `ai-feature.png`. |
| `CLAUDE.md`                        | Contributor / AI-assistant guide — covers auth pattern, entity field naming (`clerkUserId`), cache/eviction pattern, env vars, known gaps |
| `docs/FIXES_AND_LEARNINGS.md`      | What was broken, why, the fix and the lesson; AI feature ideas; Render + Vercel guide |
| `docs/codebase-summaries/`         | **This file** + `archive/`. Its `README.md` defines the naming and update rule. |
| `PORTFOLIO_API_DOCUMENTATION.md`   | 50+ endpoint reference, 4 workflow guides, error codes                              |
| `PERFORMANCE_OPTIMIZATIONS.md`     | Index strategy, cache design, benchmark estimates                                   |
| `INDIAN_STOCK_SYMBOLS.md`          | NSE/BSE → Yahoo symbol mapping reference                                            |
| `WEEK1…WEEK5_LEARNINGS.md`         | Weekly dev journal from initial setup through all 6 calculators                      |

### Screenshots (`docs/screenshots/`)
- `heropage.png` — landing page hero
- `dashboard.png` — portfolio overview
- `ai-feature.png` — AI "Explain this result" card with follow-up pills on the Loan calculator

---

## 13. Known Gaps / Incomplete Items (still open)

1. **No Flyway / Liquibase** — schema managed by `ddl-auto: update`. Add migrations before real users depend on the data.
2. **Not deployed yet** — `Dockerfile`, `.dockerignore` and `frontend/vercel.json` are ready; the steps are in the guide.
3. **AI rate limiter is in memory** — resets on restart and counts per server.
4. **Swagger UI is public.**
5. **No Privacy or Terms pages** — needed before a public launch.
6. **User emails** are stored only if the Clerk session token has an `email` claim.
7. **Price data is unofficial** — Yahoo has no SLA. History before a symbol's first price is valued at cost and listed in `symbolsValuedAtCost`.
8. **No NSE data in TradingView embeds** — Indian widgets show BSE prices, and only the SENSEX heatmap is offered.
9. **Demo data is per browser tab** and its analytics are computed in JavaScript.
10. **Not yet tested**: signed-in screens with a real Clerk login, and a physical phone.

---

## 14. Engineering Decisions Worth Calling Out

- **Identity comes from the JWT, never the URL.** Controllers use `@AuthenticationPrincipal Jwt jwt` + `jwt.getSubject()`; `userId` is never a path param, query param, or body field.
- **`BigDecimal` all the way down.** Every monetary value uses `BigDecimal` with `RoundingMode.HALF_UP`. XIRR uses Newton-Raphson with a bisection fallback.
- **Cached service extracted into its own bean.** `AiPortfolioAnalysisService` exists as a separate `@Service` purely so Spring's AOP proxy can intercept the `@Cacheable` call — calling a `@Cacheable` method from within the same bean bypasses the proxy silently.
- **Transactions are the source of truth.** A holding is always the replay of its transactions, so there is no separate reversal code to get wrong.
- **External failures are visible.** AI failures are a 503, never text that looks like an answer. A fundamentals failure for one symbol does not stop the analysis.
- **Rate limiting at the service boundary.** `AiRateLimiter.checkAndConsume(userId)` is called at the top of every AI controller method. The exception is translated to 429 with `Retry-After` by `GlobalExceptionHandler`. The frontend renders "hit the AI limit, try again in ~N min".
- **Prompts centralised.** All 10 calculator templates + the portfolio prompt + the two follow-up system prompts live in `PromptBuilder`. Context is truncated to 8000 chars before being sent to the LLM.
- **YAML env-var fallback chain.** `application.yml` reads `${SPRING_DATASOURCE_URL:${DATABASE_URL:jdbc:postgresql://localhost:5432/moneymatters}}` so both the Spring-native and the legacy variable names work.
- **PowerShell DX.** `run-backend.ps1` was added because `source .env` doesn't exist on Windows. Without it, Spring fell back to `localhost:5432` on first run.

---

## 15. Commit-by-Commit Summary of Recent Changes

| Commit    | Scope                                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fix` commits of 2026-12-23 | **Full fix pass** — one commit for the backend, one for the frontend, one for the docs and this summary. See §0. |
| `9851564` | **Try Live Demo + slate redesign** — `frontend/src/demo/` sandbox (Axios adapter, seed data, driver.js tour, banner), public calculator endpoints, whole-frontend light navy/slate redesign, favicon, `Transactions` `uid` fix, sortable-header fix, CLAUDE.md demo notes, this summary. |
| `47424db` | Untracked `.claude/settings.local.json`. |
| `ed2c13c` | **Markets hub + Watchlist** — new `market/` and `watchlist/` backend modules with tests, Markets + StockDetail pages, TradingView widget hook, auth-aware landing CTAs, real Clerk user data in Header/Dashboard/Settings, Portfolio prefill, two new caches, this summary. |
| `7ac8c39` | Summary versioning — moved summaries into `docs/codebase-summaries/` with dated names + `archive/`. |
| `9f2f602`, `8d7f8b0`, `3e68eee` | `.gitignore` tweak, local settings, added the 2026-04-24 summary. |
| `ebc6d35` | Merge `master` into `main` — resolved the `application.yml` conflict between the SPRING_DATASOURCE_* fallback chain (main) and the older DATABASE_* variant (master), keeping the fallback chain. |
| `8b4cbc8` | **Full AI module** — 12 new backend files under `ai/` + 2 new frontend components + `aiApi` in `api.js` + `run-backend.ps1` + README rewrite + 3 screenshots. 34 files changed, +1613 / −267. Issues resolved: Spring cache self-invocation bug, partial-failure UX, PowerShell `.env` loading, API-key hygiene. |
| `eccf982` | `CLAUDE.md` updated to document the Clerk auth feature end-to-end: JWT extraction, `ensureUserExists`, entity naming, test pattern, env vars.                   |
| `3998741` | **Clerk JWT on the backend** — `SecurityConfig`, env vars, `@AuthenticationPrincipal Jwt jwt` on every controller, `UserService.ensureUserExists`, `Holding`/`Transaction` renamed `userId → clerkUserId`, repositories renamed, tests migrated to `jwt()` post-processor. `pom.xml` adds `spring-boot-starter-oauth2-resource-server` and `spring-security-test`. |
| `50e7b87` | Same Clerk-auth body committed earlier in the day via a side branch; kept in history.                                                                          |
| `cf5261b` | **Clerk frontend migration complete** — `Login.jsx` and `Register.jsx` render `<SignIn />`/`<SignUp />`; `App.jsx` wraps in `<SignedIn>`; `setupAxiosInterceptor.js` attaches Clerk JWT; `Sidebar.jsx` reads user from Clerk; `main.jsx` bootstraps `<ClerkProvider>`. Legacy `localStorage.userId` removed. |
| `3cd9f6c` | Added `MoneyMatters_Codebase_Analysis.md`, updated `CLAUDE.md`, added `setupAxiosInterceptor.js`, polished `main.jsx` Clerk wiring.                            |
| `63e0719` | Clerk provider mounted in the frontend + **portfolio stock autocomplete** using `nifty500.json` (3502 rows) with exchange detection and Yahoo-symbol prefill.  |

---

## 16. Quick-Start Checklist (today)

1. Copy `.env.example` → `.env`; fill in `SPRING_DATASOURCE_*`, `CLERK_JWK_SET_URI`, `CLERK_ISSUER_URI`, `CORS_ALLOWED_ORIGINS`, `NVIDIA_API_KEY`.
2. Copy `frontend/.env.example` → `frontend/.env`; set `VITE_CLERK_PUBLISHABLE_KEY`.
3. Backend: on Windows run `.\run-backend.ps1`; on *nix run `set -a && source .env && set +a && mvn spring-boot:run`.
4. Frontend: `cd frontend && npm install && npm run dev`.
5. Hit `http://localhost:5173`, sign in with Clerk, add a holding (autocomplete will suggest NSE/BSE symbols), and click **Analyse my portfolio** on the Portfolio page to exercise the full stack end-to-end.
6. Log out (or use a private window) and click **Try Live Demo** on the landing page to run the sandbox + guided tour without signing in.
7. Open **Markets**, search a stock (e.g. "tcs" or "apple"), add it to the watchlist, and use **Add to Portfolio** on its page to exercise the market + watchlist modules.
