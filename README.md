# Cadence Daily Tracker

Production-ready Daily Tracker application for managing daily tasks, long-term goals and milestones, scheduled reminders, habit streaks, daily markdown reflections, and weekly productivity analytics.

## Features

- **Authentication & Persistence**: Google Sign-In via Firebase Authentication (`firebase-applet-config.json`) with per-user Firestore collections secured by `firestore.rules`, plus an offline-ready Demo Workspace persisted in `localStorage`.
- **Task Management**: Priority coding (`High`, `Medium`, `Low`), categories, statuses (`Pending`, `In Progress`, `Completed`, `Cancelled`), due dates, estimated vs. actual hours, debounced search, bulk completion, task reordering, list/schedule views, and recent completions.
- **Goals & Milestones**: Goal categorization, target dates, timeline view, animated progress bars, and milestone checklists that automatically update parent goal completion percentage.
- **Reminders & Schedule**: Date/time picker, active/inactive toggle, recurrence (`Once`, `Daily`, `Weekly`, `Monthly`), live countdown timers, snooze (`15m`), dismiss, and in-app due banners.
- **Daily Journal**: Date-indexed reflections, reflection prompt selector, mood tracking, Markdown write/preview mode, attachment metadata, and calendar history browser.
- **Habits Tracker**: Daily/Weekly/Monthly habits, streak & best-streak counters, and interactive 28-day visual completion grid.
- **Dashboard & Analytics**: KPI summary strip, Chart.js weekly activity & goal trajectory charts, Focus (Pomodoro) timer, achievement badges, light/dark mode, and CSV/JSON export & restore.

## Local Development

```bash
npm install
npm run dev
```

Run typechecking and unit tests:

```bash
npm run lint
npx --yes tsx --test src/utils/trackerLogic.test.ts firestore.rules.test.ts
npx eslint firestore.rules
```

Build for production:

```bash
npm run build
```

## Desktop App Usage

### Option 1: Install Directly as a Standalone Desktop App (PWA)
1. Open the hosted app URL in Chrome, Edge, Brave, or Safari (macOS Sonoma+).
2. Click **Install Desktop App** in the sidebar or **Settings → Desktop App & Offline Support** (or use the browser's **Install** icon).
3. Launch Cadence from your desktop, Start Menu, Dock, or Spotlight in its own standalone window with offline service worker caching.

### Option 2: Native Electron Desktop App (`.dmg`, `.exe`, `.AppImage`)
Requires Node.js on your local workstation:

```bash
# Launch native desktop window from built dist/
npm run desktop

# Package native installers for macOS / Windows / Linux into ./release
npm run desktop:package
```

---

## Cloud Run Deployment Guide (`gcloud`)

### 1. Enable Required APIs & Create Artifact Registry

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="asia-northeast1"
export SERVICE_NAME="cadence-daily-tracker"

gcloud config set project "$PROJECT_ID"
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  monitoring.googleapis.com \
  logging.googleapis.com \
  sqladmin.googleapis.com

gcloud artifacts repositories create cadence-apps \
  --repository-format=docker \
  --location="$REGION" \
  --description="Cadence Daily Tracker container images"
```

### 2. Build & Deploy to Cloud Run with Auto-Scaling

```bash
gcloud builds submit \
  --tag "${REGION}-docker.pkg.dev/${PROJECT_ID}/cadence-apps/${SERVICE_NAME}:latest"

gcloud run deploy "$SERVICE_NAME" \
  --image="${REGION}-docker.pkg.dev/${PROJECT_ID}/cadence-apps/${SERVICE_NAME}:latest" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --min-instances=0 \
  --max-instances=10 \
  --concurrency=80 \
  --cpu=1 \
  --memory=512Mi \
  --timeout=60s
```

*(If attaching a Cloud SQL PostgreSQL instance to an Express backend service, add `--add-cloudsql-instances="${PROJECT_ID}:${REGION}:cadence-pg"` and mount `SQL_USER` / `SQL_PASSWORD` from Secret Manager via `--set-secrets`.)*

### 3. HTTPS Custom Domain Mapping

```bash
gcloud beta run domain-mappings create \
  --service="$SERVICE_NAME" \
  --domain="tracker.yourdomain.com" \
  --region="$REGION"
```

Follow the DNS `CNAME` / `A` / `AAAA` records printed by the command; Google-managed TLS certificates provision automatically once DNS propagates.

### 4. Monitoring & Logging

```bash
# Stream Cloud Run request & application logs
gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=${SERVICE_NAME}" \
  --limit=50 \
  --format="table(timestamp,severity,textPayload)"

# Create an uptime check on the deployed service URL
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" --region="$REGION" --format="value(status.url)")
echo "Deployed URL: $SERVICE_URL"
```

### 5. GitHub CI/CD Setup

The workflow in `.github/workflows/deploy-cloud-run.yml` runs typechecks, unit tests, builds the container image, and deploys to Cloud Run on every push to `main`. Configure the following repository secrets in GitHub:
- `GCP_PROJECT_ID`
- `GCP_WORKLOAD_IDENTITY_PROVIDER`
- `GCP_SERVICE_ACCOUNT`
