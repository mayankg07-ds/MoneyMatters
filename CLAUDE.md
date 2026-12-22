# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**MoneyMatters** is a full-stack Indian personal finance platform:
- **Backend**: Spring Boot 3.2 (Java 17), port `8082`, context path `/api`
- **Frontend**: React 19 + Vite, port `5173`
- **Database**: PostgreSQL (Neon) via `SPRING_DATASOURCE_*` env vars; H2 only in tests and the optional `local` profile
- **Auth**: Clerk (frontend) + Spring Security OAuth2 Resource Server (backend JWT validation)

## Commands

### Backend
```bash
# Run (from repo root) — load env vars first (Windows: `.\run-backend.ps1`)
set -a && source .env && set +a
mvn spring-boot:run

# Build (skip tests)
mvn clean package -DskipTests

# Run all tests
mvn test

# Run a single test class
mvn test -Dtest=SIPCalculatorServiceTest

# Run a specific test method
mvn test -Dtest=SIPCalculatorServiceTest#testBasicSIPCalculation
```

> Note: `mvnw` wrapper is in `.gitignore` and not present in the repo. Use system `mvn` instead.

### Frontend
```bash
cd frontend

# Dev server
npm run dev

# Build
npm run build

# Lint
npm run lint
```

### Dev URLs
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8082/api`
- Swagger UI: `http://localhost:8082/api/swagger-ui/index.html`
- Health: `http://localhost:8082/api/actuator/health`

## Architecture

### Backend Package Structure (`com.moneymatters`)

```
common/
  config/       SecurityConfig (JWT auth), WebConfig (CORS — origins from env), CacheConfig
  dto/          ApiResponse<T> — uniform {success, data, message, timestamp} wrapper
  exception/    GlobalExceptionHandler (@RestControllerAdvice)

user/           User entity + UserRepository + UserService (auto-creates user on first JWT request)

calculators/    Stateless POST endpoints — no DB, pure math
  service/      FinancialMathService (FV/PV/EMI primitives), 6 calculator Impl classes
  controller/   6 controllers under /api/v1/calculators/
  dto/          Request/Response DTOs + ChartPoint (used by all calculators for chart data)
  util/         CalculationUtils (BigDecimal helpers, always use these for financial math)

portfolio/      Stateful CRUD module
  entity/       Holding, Transaction (JPA with composite indexes)
  repository/   HoldingRepository, TransactionRepository
  service/      HoldingServiceImpl, TransactionServiceImpl,
                PortfolioLedgerService (record/remove/rebuild a holding from its transactions),
                PortfolioAnalyticsServiceImpl (@Cacheable), StockPriceService (@Cacheable),
                PriceUpdateService (@Scheduled)
  controller/   HoldingController, TransactionController,
                PortfolioAnalyticsController, StockPriceController
  util/         LedgerCalculator (FIFO replay), XIRRCalculator (Newton-Raphson, bisection fallback)
```

### Calculator Endpoints (all `POST /api/v1/calculators/...`)
| Calculator | Path |
|---|---|
| SIP Step-up | `/sip-stepup/calculate` |
| Retirement Planner | `/retirement/plan` |
| Loan Analyzer | `/loan/analyze` |
| Loan Comparison | `/loan/compare` |
| Asset Allocation | `/asset-allocation/rebalance` |
| Cashflow Planner | `/cashflow/project` |
| SWP | `/swp/calculate` |

FD, RD, PPF calculators are **frontend-only** (no backend endpoints).

### Portfolio Endpoints (all under `/api/v1/portfolio/`)
All portfolio endpoints require a valid Clerk JWT Bearer token. `userId` is extracted from `jwt.getSubject()` — never passed in the URL or body.

- Holdings: `/holdings` (CRUD), `/holdings/user` (list), `/holdings/user/summary`, `/holdings/user/refresh-prices`
- Transactions: `/transactions` (CRUD), `/transactions/user`, `/transactions/user/symbol/{symbol}` (supports BUY, SELL, DIVIDEND, BONUS, SPLIT)
- Analytics: `/analytics/user` (XIRR, CAGR, gainers/losers — cached per userId), `/analytics/user/date-range`, `/analytics/user/history?startDate=` (real daily values)
- Stock Prices: `/prices/current/{symbol}`, `/prices/details/{symbol}`, `/prices/update/user`

### Frontend Structure (`frontend/src/`)
- `App.jsx` — router root (pages are lazy-loaded via the `PAGES` map); `ProtectedRoute` uses Clerk's `useAuth()`; calls `useAxiosInterceptor()` in `AppLayout` to attach JWT to every request
- `services/setupAxiosInterceptor.js` — React hook (`useLayoutEffect`, so it runs before pages fetch) that attaches Clerk `getToken()` as `Authorization: Bearer <token>` on all Axios requests
- `services/api.js` — centralized Axios service layer; all portfolio API calls are here; no `userId` params (identity comes from JWT)
- `pages/` — one file per route; calculator pages under `pages/calculators/`
- `components/` — shared UI: `Sidebar`, `Header`, `Modal`, `Pagination`, `Markdown`; `components/calculators/` has the shared calculator layout and `SliderField`; landing page sections under `components/landing/`
- `hooks/` — `useCalculator` (server is the only source of results, no client fallback), `useAi`, `useSort`, `useToast`
- `lib/` — `format`, `errors`, `csv`, `charts` (registers Chart.js; every file that draws a chart must import it)
- Phones: add `stack` to a `data-table` and `data-label` to its cells to get cards; responsive rules are at the end of `index.css`
- `pages/Register.jsx` — uses Clerk's `<SignUp />` component; no custom form or localStorage
- `demo/` — "Try Live Demo" mode (no sign-in). Flag in `sessionStorage` (`isDemo()`); `ProtectedRoute` lets demo visitors through; `api.js` swaps in `demoAdapter`, which serves portfolio/transactions/analytics/watchlist/market-search from a seeded sandbox (`demoData.js`) and passes `/calculators/*` to the real backend (public via `SecurityConfig`). Use `useAppUser()` instead of Clerk's `useUser()` for display names. `demoTour.js` is the driver.js walkthrough; its steps use CSS selectors (`.stats-grid`, `#holdings-table`, `#add-holding-btn`, `.calc-grid`, `.mkt-watchlist`…) — keep them in sync when changing those pages. `demoLedger.js` follows the same rules as the backend ledger. New portfolio endpoints need a matching route in `demoAdapter.js`.

### Key Cross-Cutting Patterns

**API Response**: Every backend endpoint returns `ApiResponse<T>` with `{success, data, message, timestamp}`.

**Financial math**: Always use `CalculationUtils` and `FinancialMathService` for monetary calculations. Never use `float`/`double` — all financial values use `BigDecimal` with `RoundingMode.HALF_UP`.

**Caching**: Caffeine caches with a lifetime each, all defined in `CacheConfig` and transaction-aware (evicted after commit). `portfolioAnalytics` and `aiPortfolioAnalysis` are keyed by `userId` and evicted on any holding/transaction change; `stockPrices` is refreshed every 15 min on weekdays 9:15–15:30 IST. Never cache nulls or failures.

**Errors**: throw `NotFoundException` (404), `BusinessRuleException` (400), `ConflictException` (409) or `AiUnavailableException` (503); `GlobalExceptionHandler` maps them.

**Stock symbols**: Yahoo Finance format — NSE uses `SYMBOL.NS`, BSE uses `CODE.BO`. The service auto-appends the suffix based on the `exchange` field. See `INDIAN_STOCK_SYMBOLS.md` for reference.

**Transactions are the source of truth**: holdings are rebuilt by replaying them by date (FIFO; BONUS = zero-cost lot; SPLIT quantity = units added; charges count in invested value, not in average price). Deleting a transaction reverses it; a change that makes the history impossible is a 409. Editing a holding's quantity/price only works while a single BUY defines it.

### Authentication Pattern

**Backend identity**: All controllers use `@AuthenticationPrincipal Jwt jwt` and extract the user via `jwt.getSubject()`. Never pass `userId` in URLs, request params, or body.

**`clerkUserId` field**: `Holding` and `Transaction` entities store `clerkUserId` (Java field) mapped to `user_id` DB column via `@Column(name = "user_id")`. Repository methods are named `*ByClerkUserId*`.

**UserService**: Call `userService.ensureUserExists(clerkUserId, email)` in mutation endpoints to auto-provision the `users` table row on first request.

**Tests**: `TestDatabaseConfig` forces every test onto a private H2 database with AI off, whatever the environment says. Integration tests use `SecurityMockMvcRequestPostProcessors.jwt()` from `spring-security-test` to inject a mock JWT — no real JWKS endpoint needed. Unit service tests pass a `TEST_USER` string constant directly to service methods.

**Environment variables** (see `.env.example`):
- `CLERK_JWK_SET_URI` — Clerk JWKS endpoint (default: `https://classic-quail-60.clerk.accounts.dev/.well-known/jwks.json`)
- `CLERK_ISSUER_URI` — Clerk issuer (default: `https://classic-quail-60.clerk.accounts.dev`)
- `CORS_ALLOWED_ORIGINS` — comma-separated allowed origins
- `SPRING_DATASOURCE_URL` (starts with `jdbc:`), `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` — PostgreSQL
- `NVIDIA_API_KEY`, optional `NVIDIA_MODEL` — AI
- `VITE_CLERK_PUBLISHABLE_KEY` — frontend env var for Clerk

## Known Issues / Gaps

History of fixes, lessons and the deployment guide: `docs/FIXES_AND_LEARNINGS.md`.

- **No Flyway/Liquibase** — schema managed by `ddl-auto: update`
- **AI rate limit is in memory** — resets on restart, per server
- **Swagger UI is public**
- **No Privacy/Terms pages** — needed before a public launch
