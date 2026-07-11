# 🩷 Pulse Fit — Fitness Tracker

A clean, modern fitness tracker with a **Python (Flask) backend** and a plain **HTML/CSS/JS frontend**. All your data — activity logs, goals, and profile — is stored locally on your machine in a JSON file, so it's still there next time you start the app.

---

## ✨ Features

- **Dashboard** — circular progress rings for today's steps, calories, and workout minutes; weekly totals; a bar chart of steps and a line chart of calories over the last 7 days; recent activity feed.
- **Log Activity** — add entries with exercise type, duration, calories burned, steps, and date. Full history with delete.
- **BMI Calculator** — enter height & weight to get your BMI, category (Underweight / Normal / Overweight / Obese), a plain-language explanation, personalized exercise tips, food suggestions, and a daily water intake target.
- **Food Suggestions** — curated breakfast, lunch, dinner, and snack ideas with calorie estimates.
- **Exercise Suggestions** — beginner, intermediate, and advanced workout ideas.
- **Goals** — set your own daily targets for steps, calories, and workout duration; the dashboard rings track progress against them.
- **Local persistence** — everything is saved server-side to `backend/data/data.json`, no external database or account needed.
- Soft, modern, responsive UI that works well on both desktop and mobile (bottom tab bar on small screens).

---

## 📂 Project structure

```
fitness-tracker/
├── backend/
│   ├── app.py              # Flask app: API + serves the frontend
│   ├── requirements.txt    # Python dependencies
│   └── data/
│       └── data.json       # auto-created local data store (git-ignore this)
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── README.md
```

---

## 🚀 Running the app

Requires **Python 3.8+**.

```bash
cd fitness-tracker/backend
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000** in your browser. That's it — one command runs both the API and the UI.

The first time it runs, `backend/data/data.json` is created automatically with default goals (10,000 steps / 500 kcal / 60 min) and an empty activity log.

---

## 🔌 API reference

| Method | Endpoint                     | Description                                   |
|--------|-------------------------------|------------------------------------------------|
| GET    | `/api/activities`             | List all logged activities                     |
| POST   | `/api/activities`              | Add an activity `{type, duration, calories, steps, date}` |
| DELETE | `/api/activities/<id>`         | Remove an activity                             |
| GET    | `/api/goals`                   | Get daily goals                                |
| PUT    | `/api/goals`                   | Update daily goals                             |
| GET    | `/api/summary`                 | Daily & weekly totals for the dashboard        |
| POST   | `/api/bmi`                     | `{height_cm, weight_kg}` → BMI + recommendations |
| GET    | `/api/profile`                 | Last-used height/weight                        |
| GET    | `/api/suggestions/food`        | Food suggestion library                        |
| GET    | `/api/suggestions/exercise`    | Exercise suggestion library                    |

---

## 🎨 Design

Built around a soft pink-purple palette:

`#DF9DE2` `#A99CC8` `#ED9DBA` `#C35CAD` `#7D2C6F` `#FDCDBD` `#DB6380`

Headings use **Fraunces** (warm, editorial serif); body text and UI use **Inter** for clarity. Deep plum (`#7D2C6F`) is reserved for headings and the nav so the overall feel stays light and airy rather than dark.

---

## 🛠 Notes for developers

- The frontend talks to the backend using plain `fetch()` calls — no build step or framework required.
- Charts are rendered with Chart.js (loaded from CDN); progress rings are hand-built SVG circles animated via `stroke-dashoffset`.
- All code is commented to make it easy to extend — e.g. add authentication, swap the JSON store for SQLite, or add more suggestion categories.
