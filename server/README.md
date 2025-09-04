


## Life Project — Lite

A lightweight self‑management and accountability app. Runs locally with Docker Compose. Persists your daily SOP plans, reports, and wellness metrics. No cloud dependency.

### 1) Quick start

```bash
git clone <this-repo>
cd life-project-app
docker compose up -d --build
```

Open `http://localhost:8080`.

Live reload of static files (HTML/CSS/JS) is enabled via a bind mount. Edit files under `server/public/` and just refresh the browser. If you change server code, run:

```bash
docker compose restart app
```

### 2) Core concepts

- **SOP**: Your structured plan (weekly targets, daily breakdown).
- **Plan (`daily_plan.v1`)**: Morning JSON for that day (Top‑3 tasks + support tasks + wellness targets).
- **Report (`daily_report.v1`)**: Evening JSON (completion %, confidence, reflections).
- **Wellness**: Parallel tracker for sleep, phone use, gym, etc.
- **ChatGPT Project**: External coach that generates the daily plan and audits your daily report.

### 3) Daily flow

**Morning**
- In your ChatGPT Project, use the “Morning Planner” prompt.
- It should return only valid JSON in schema `daily_plan.v1` (ISO date YYYY‑MM‑DD). 3 Top tasks, 2–4 support tasks, wellness targets. No prose.
- Copy JSON → paste in Plan tab → Save.
- Go to Today tab → select today’s date → Load.

**During the day**
- Work off the Today view. Tick tasks, log wellness (phone mins, gym, food, etc).

**Evening**
- Fill statuses, notes, reflection → click “Save daily_report.v1” → Download report JSON.
- Paste that JSON into your ChatGPT Project with the “Night Auditor” prompt (grades MVD, lists blockers, gives one tweak for tomorrow).

### 4) JSON examples

Plan (`daily_plan.v1`):

```json
{
  "schema": "daily_plan.v1",
  "project": "Staff-Prep",
  "date": "2025-09-05",
  "week_index": 1,
  "top3": [
    { "id": "t1", "title": "LeetCode: Two Sum (E)", "required": true, "est_effort_min": 45 },
    { "id": "t2", "title": "LeetCode: Valid Anagram (E)", "required": true, "est_effort_min": 35 },
    { "id": "t3", "title": "LeetCode: Group Anagrams (M)", "required": true, "est_effort_min": 60 }
  ],
  "tasks": [
    { "id": "t4", "title": "LeetCode: Contains Duplicate (E)", "required": false, "est_effort_min": 30 },
    { "id": "t5", "title": "Anki 15′", "type": "habit", "required": true },
    { "id": "t6", "title": "BaaS: publish README roadmap", "required": false, "est_effort_min": 60 }
  ],
  "wellness_targets": { "sleep_hours_min": 7, "phone_minutes_max": 90, "porn_disallowed": true },
  "success_rule": "mvd_plus_two"
}
```

Report (`daily_report.v1`):

```json
{
  "schema": "daily_report.v1",
  "project": "Staff-Prep",
  "date": "2025-09-05",
  "top3": [
    { "id": "t1", "status": "done", "percent_done": 100, "rating_confidence": 10, "notes": "…" }
  ],
  "tasks": [
    { "id": "t5", "status": "done", "percent_done": 100, "rating_confidence": 10, "notes": "Anki done." }
  ],
  "wellness": { "sleep_hours": 6.5, "phone_minutes": 120, "porn": false, "gym": { "done": true } },
  "blocks": { "deep": 2 },
  "mvd": true,
  "anki": true,
  "sunlight": true,
  "lights_out_on_time": false,
  "reflection": "Finished all core tasks, weak on sleep discipline."
}
```

Later day example (shortened):

```json
{
  "schema": "daily_plan.v1",
  "project": "Staff-Prep",
  "date": "2025-09-17",
  "week_index": 3,
  "top3": [
    { "id": "t1", "title": "Graph: BFS & cycle detection (M)", "required": true },
    { "id": "t2", "title": "Implement rate limiting (token bucket)", "required": true },
    { "id": "t3", "title": "Deploy hello-service on EKS", "required": true }
  ],
  "tasks": [
    { "id": "t4", "title": "Anki 15′", "type": "habit", "required": true },
    { "id": "t5", "title": "Post LinkedIn EKS write-up", "required": false }
  ],
  "wellness_targets": { "sleep_hours_min": 7, "phone_minutes_max": 80 }
}
```

```json
{
  "schema": "daily_report.v1",
  "project": "Staff-Prep",
  "date": "2025-09-17",
  "top3": [ { "id": "t1", "status": "partial", "percent_done": 70 } ],
  "wellness": { "sleep_hours": 5, "phone_minutes": 160, "gym": { "done": false } },
  "reflection": "Struggled with phone distraction, didn’t gym. Will shift gym to morning."
}
```

### 5) Long‑term usage

Keep one ChatGPT Project with:
- SOP as a pinned file
- Latest weekly log (summarized from daily reports)

Daily:
- Morning → generate plan JSON
- Evening → upload report JSON for audit

Weekly:
- Compress 7 reports into one “Weekly Log” note and update the Project