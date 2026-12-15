# Entrelacs Employee & HR Wellbeing Portal

Employees can save a private check-in, return later and review their submitted results. HR can view monthly statistics for its own organization or a single team.

This fictional, non-clinical exercise uses synthetic data only. It has no diagnostic meaning and does not implement the Lacis psychometric engine.

## Run locally

Install Docker with the Compose v2 plugin. From the repository root, run

```sh
docker compose up --build
```

Open [the portal](http://localhost:5173). The [API documentation](http://localhost:8000/docs) and [health endpoint](http://localhost:8000/health) are also available locally. The first build downloads the images and dependencies. For a background start that waits for readiness, use `docker compose up --build -d --wait`.

PostgreSQL 16 initializes a named volume. Once the database is healthy, the API runs `alembic upgrade head`, seeds the demo and starts Uvicorn. The web service waits for a healthy API. Only the web and API ports are published, both on loopback.

No environment file is required. To override the local database password, copy `.env.example` to `.env` before first startup and choose a URL-safe value. The database initializes credentials only on an empty volume. Never commit `.env`. Compose supplies `DATABASE_URL` to the API and `VITE_API_URL` to the web service. Both use the local defaults in `docker-compose.yml`.

```sh
docker compose ps
docker compose exec api alembic current
docker compose exec api alembic check
docker compose exec api python -m app.seed
docker compose down
```

Seeding runs in one transaction, skips existing organizations and preserves edits. Running `down` keeps the database. For a separate clean dataset, stop the current stack and run `docker compose -p entrelacs-fresh up --build` with an unused project name.

## Local demonstration only

All accounts are fictional and share the local demonstration password `DemoPass123!`. Never use these credentials for a real service or enter personal data.

| Organization | Role | Email | What to try |
| --- | --- | --- | --- |
| Northstar Labs | Employee | `alex.morgan@northstar.demo` | Resume two saved answers and open two earlier results |
| Northstar Labs | Employee | `drew.carter@northstar.demo` | Start with no submissions on a fresh seed |
| Northstar Labs | HR | `hr.admin@northstar.demo` | Switch between Engineering, Product, People and New Ventures |
| Cedar Collective | Employee | `emerson.gray@cedar.demo` | Compare two submitted check-ins |
| Cedar Collective | HR | `hr.admin@cedar.demo` | View Operations, Research and People |

Select a demo account on the sign-in screen or enter the email manually. Use the profile button to sign out.

## Employee walkthrough

1. Sign in as Drew. Start a check-in, choose 8 for the first question and select **Save draft & leave**.
2. Refresh or sign out and back in. Resume the saved check-in. Choose 6 and 10 for the remaining questions.
3. Submit and verify **80.0 / 100** and the three original answers. Return to the overview to start another check-in or open earlier results.

The questions are fixed. Higher values mean a more positive response.

1. How connected do you feel to the people around you?
2. How supported do you feel at work?
3. How manageable does your workload feel?

Each answer must be an integer from 0 through 10. The API accepts partial drafts and requires all three answers for submission. It calculates `round(((connection + support + workload) / 3) * 10, 1)` from the saved values. The browser never supplies the result.

A partial unique index allows one draft per employee. Saves replace the draft's answers within a transaction. The form keeps entered values if a request fails. Submission locks the owned row, checks its status and the saved timestamp sent by the UI, then stores the score and completion time. Subsequent attempts to submit the same record return HTTP 409. Submitted results are read-only through the API.

## HR reporting

The fixed month is **December 2026**, from December 1 at 00:00 UTC up to, but excluding, January 1, 2027. A new submission uses the actual server time. Outside this interval it still appears in personal history.

All seeded employees are active and eligible. HR accounts are excluded. Membership stays fixed. The API filters completed records by organization, optional team and month before selecting the latest submission per employee. Record ID breaks exact timestamp ties. Drafts never count, including drafts saved after a submission.

- Respondents are distinct employees with a qualifying submission.
- Participation is `100 * respondents / eligible employees`, displayed to one decimal place. A zero denominator returns `null` and displays **No eligible employees**.
- The average is the mean of the latest stored scores, rounded to one decimal place. Below five respondents the backend skips the mean and returns `average_score: null`. The dashboard shows **Insufficient responses** and retains counts and participation.

Expected results on a fresh seed, before interactive tests or manual submissions.

| Group | Respondents / eligible | Participation | Average |
| --- | ---: | ---: | ---: |
| Northstar Labs | 7 / 12 | 58.3% | 63.3 |
| Engineering | 5 / 6 | 83.3% | 64.7 |
| Product | 2 / 4 | 50.0% | Withheld |
| People (Northstar) | 0 / 2 | 0.0% | Withheld |
| New Ventures | 0 / 0 | No eligible employees | Withheld |
| Cedar Collective | 6 / 10 | 60.0% | 68.9 |

The seed defines 22 employees, two HR accounts, seven teams, 15 submissions and four partial drafts. Membership, identifiers, response values and dates are deterministic. Password salts are random.

## Architecture and access

- **React, TypeScript and Vite** render role-specific routes. Native radio groups support keyboard input. The browser sends a bearer token stored in the current tab's session storage.
- **Python 3.12 and FastAPI** validate requests with Pydantic. Argon2id verifies passwords. The API verifies the signed token and reloads the active user on each request. Role, organization and employee ownership come from the database.
- **SQLAlchemy, PostgreSQL and Alembic** store organizations, teams, users, assessments, answers and audit events. Login, submission and dashboard audit events exclude answer values and scores.

Employee queries require both the authenticated employee and organization. HR routes validate team IDs against the authenticated organization. The dashboard exposes team options and aggregate data only. The API denies HR access to individual results and denies employees access to the dashboard.

## Verification

Start Compose first. In another terminal, run the backend tests in the API container. They use an isolated in-memory SQLite database.

```sh
docker compose exec api pytest -q
```

For a local Python 3.12 virtual environment, activate it and run

```sh
cd backend
python -m pip install -r requirements.txt
pytest -q
```

With Node.js 22.12+ or 24 installed, run the frontend checks from the repository root.

```sh
cd frontend
npm ci
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

`npm test` runs Vitest. The production build runs TypeScript checking and writes the Vite bundle to `frontend/dist`. On Linux, use `npx playwright install --with-deps chromium --only-shell` if browser libraries are missing.

Playwright uses the running Compose stack and **writes synthetic submissions** for Drew Carter and Finley Brooks. It checks failed saves, refresh and sign-in recovery, scoring, dashboard filtering and concurrent submission against real PostgreSQL. Use a fresh seed for the reference numbers. GitHub Actions runs the same stack, migration check, tests and build on pull requests and pushes to `main`.

## Scope and limitations

- Local demo only. The API generates a random signing key on startup, so restarts invalidate tokens. Sign in again to recover a saved draft. Tokens expire after 60 minutes. Sign-out clears the current tab's token.
- Drafts require an explicit save. Concurrent edits to an open draft are last-write-wins. There is no collaborative editing or automatic recovery of unsaved changes after closing the tab.
- Counts can reveal participation. Comparing overlapping teams and organization totals, or comparing reports before and after a change, can narrow down an individual's contribution. Threshold suppression alone cannot guarantee anonymity.
- The dataset is small. The API selects the latest submissions in memory. Registration, password recovery, email, deployment and clinical interpretation are outside the exercise.
