"""
Pulse Fit — Fitness Tracker Backend
====================================
A small Flask API that powers the Pulse Fit tracker.

Responsibilities:
    - Persist activity logs, goals and profile data to a local JSON file
      (acts as the "database" so everything survives a server restart).
    - Compute daily / weekly summaries for the dashboard.
    - Calculate BMI and return category-specific recommendations
      (exercise, food, water intake).
    - Serve static suggestion content (food & exercise libraries).
    - Serve the frontend (index.html / style.css / script.js) so the
      whole app can be launched with a single `python app.py`.

Run with:
    pip install -r requirements.txt
    python app.py
Then open http://127.0.0.1:5000 in your browser.
"""

import json
import os
import uuid
from datetime import datetime, timedelta

from flask import Flask, jsonify, request, send_from_directory

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(os.path.dirname(BASE_DIR), "frontend")
DATA_DIR = os.path.join(BASE_DIR, "data")
DATA_FILE = os.path.join(DATA_DIR, "data.json")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

# Default shape of the local "database"
DEFAULT_DATA = {
    "activities": [],           # every logged workout / activity entry
    "goals": {                  # daily targets used for progress rings
        "steps": 10000,
        "calories": 500,
        "duration": 60           # minutes
    },
    "profile": {                 # last BMI inputs, remembered between visits
        "height_cm": None,
        "weight_kg": None
    }
}


def ensure_data_file():
    """Create the data folder/file with sensible defaults if missing."""
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(DATA_FILE):
        with open(DATA_FILE, "w") as f:
            json.dump(DEFAULT_DATA, f, indent=2)


def load_data():
    ensure_data_file()
    with open(DATA_FILE, "r") as f:
        return json.load(f)


def save_data(data):
    with open(DATA_FILE, "w") as f:
        json.dump(data, f, indent=2)


# ---------------------------------------------------------------------------
# Static suggestion libraries
# ---------------------------------------------------------------------------

FOOD_SUGGESTIONS = {
    "breakfast": [
        {"name": "Greek yogurt with berries & honey", "calories": 250},
        {"name": "Oatmeal topped with banana & almonds", "calories": 300},
        {"name": "Veggie omelette with whole-grain toast", "calories": 320},
        {"name": "Smoothie: spinach, mango, chia & almond milk", "calories": 220},
    ],
    "lunch": [
        {"name": "Grilled chicken salad with olive oil dressing", "calories": 420},
        {"name": "Quinoa bowl with chickpeas & roasted veggies", "calories": 450},
        {"name": "Turkey & avocado wrap with side salad", "calories": 400},
        {"name": "Lentil soup with a slice of whole-grain bread", "calories": 380},
    ],
    "dinner": [
        {"name": "Baked salmon with steamed broccoli & brown rice", "calories": 480},
        {"name": "Stir-fried tofu with mixed vegetables", "calories": 400},
        {"name": "Grilled lean beef with sweet potato", "calories": 500},
        {"name": "Zucchini noodles with turkey meatballs", "calories": 380},
    ],
    "snacks": [
        {"name": "Handful of mixed nuts", "calories": 170},
        {"name": "Apple slices with peanut butter", "calories": 190},
        {"name": "Carrot sticks with hummus", "calories": 140},
        {"name": "Protein shake", "calories": 160},
    ],
}

EXERCISE_SUGGESTIONS = {
    "beginner": [
        {"name": "Brisk 20-minute walk", "duration": 20},
        {"name": "Bodyweight squats — 3 sets of 10", "duration": 10},
        {"name": "Gentle yoga flow", "duration": 15},
        {"name": "Stair climbing — 5 minutes", "duration": 5},
    ],
    "intermediate": [
        {"name": "30-minute jog", "duration": 30},
        {"name": "Circuit: push-ups, lunges, plank — 3 rounds", "duration": 25},
        {"name": "Cycling", "duration": 40},
        {"name": "Swimming laps", "duration": 30},
    ],
    "advanced": [
        {"name": "HIIT interval training", "duration": 35},
        {"name": "5K run at pace", "duration": 30},
        {"name": "Heavy strength training session", "duration": 50},
        {"name": "CrossFit-style WOD", "duration": 40},
    ],
}


def bmi_category_details(bmi):
    """Return category name, explanation and personalised tips for a BMI value."""
    if bmi < 18.5:
        return {
            "category": "Underweight",
            "explanation": (
                "Your weight is below the range considered healthy for your height. "
                "Focus on nutrient-dense meals and strength building."
            ),
            "exercise": [
                "Light strength training 3x/week to build muscle",
                "Low-impact cardio like walking or swimming",
                "Yoga for flexibility and stress management",
            ],
            "food": [
                "Add calorie-dense but nutritious foods: nuts, avocado, whole grains",
                "Include a protein source with every meal",
                "Eat frequent, smaller meals throughout the day",
            ],
            "water_liters": 2.0,
        }
    elif bmi < 25:
        return {
            "category": "Normal",
            "explanation": (
                "Your BMI is within the healthy range. Keep up balanced habits "
                "to maintain your current health."
            ),
            "exercise": [
                "150 minutes of moderate cardio per week",
                "Strength training 2-3x/week",
                "Mix in flexibility and mobility work",
            ],
            "food": [
                "Maintain a balanced plate: lean protein, whole grains, vegetables",
                "Limit processed sugar and refined carbs",
                "Stay consistent with meal timing",
            ],
            "water_liters": 2.5,
        }
    elif bmi < 30:
        return {
            "category": "Overweight",
            "explanation": (
                "Your BMI is above the healthy range. Small, sustainable changes "
                "to activity and diet can help you move toward a healthier range."
            ),
            "exercise": [
                "Brisk walking or cycling 30 min/day",
                "Bodyweight circuit training 3x/week",
                "Gradually increase daily step count",
            ],
            "food": [
                "Prioritize vegetables and lean protein to stay full longer",
                "Reduce portion sizes and sugary drinks",
                "Plan meals ahead to avoid impulsive snacking",
            ],
            "water_liters": 3.0,
        }
    else:
        return {
            "category": "Obese",
            "explanation": (
                "Your BMI falls in a range associated with higher health risk. "
                "A gradual, sustainable approach to activity and nutrition, "
                "ideally with guidance from a healthcare professional, is recommended."
            ),
            "exercise": [
                "Start with low-impact activity: walking, swimming, cycling",
                "Aim for consistency over intensity at first",
                "Consider guided sessions with a trainer or physiotherapist",
            ],
            "food": [
                "Focus on whole foods, lean proteins and plenty of vegetables",
                "Reduce sugary drinks and fried, processed foods",
                "Consult a nutritionist for a personalized meal plan",
            ],
            "water_liters": 3.5,
        }


# ---------------------------------------------------------------------------
# Activity endpoints
# ---------------------------------------------------------------------------

@app.route("/api/activities", methods=["GET"])
def get_activities():
    data = load_data()
    return jsonify(data["activities"])


@app.route("/api/activities", methods=["POST"])
def add_activity():
    payload = request.get_json(force=True) or {}

    exercise_type = (payload.get("type") or "").strip()
    if not exercise_type:
        return jsonify({"error": "Exercise type is required"}), 400

    entry = {
        "id": str(uuid.uuid4()),
        "type": exercise_type,
        "duration": float(payload.get("duration") or 0),   # minutes
        "calories": float(payload.get("calories") or 0),
        "steps": int(payload.get("steps") or 0),
        "date": payload.get("date") or datetime.now().strftime("%Y-%m-%d"),
        "created_at": datetime.now().isoformat(),
    }

    data = load_data()
    data["activities"].append(entry)
    save_data(data)
    return jsonify(entry), 201


@app.route("/api/activities/<activity_id>", methods=["DELETE"])
def delete_activity(activity_id):
    data = load_data()
    before = len(data["activities"])
    data["activities"] = [a for a in data["activities"] if a["id"] != activity_id]
    if len(data["activities"]) == before:
        return jsonify({"error": "Activity not found"}), 404
    save_data(data)
    return jsonify({"success": True})


# ---------------------------------------------------------------------------
# Goals endpoints
# ---------------------------------------------------------------------------

@app.route("/api/goals", methods=["GET"])
def get_goals():
    data = load_data()
    return jsonify(data["goals"])


@app.route("/api/goals", methods=["PUT"])
def update_goals():
    payload = request.get_json(force=True) or {}
    data = load_data()
    for key in ("steps", "calories", "duration"):
        if key in payload:
            try:
                data["goals"][key] = float(payload[key])
            except (TypeError, ValueError):
                pass
    save_data(data)
    return jsonify(data["goals"])


# ---------------------------------------------------------------------------
# Summary endpoint (dashboard)
# ---------------------------------------------------------------------------

@app.route("/api/summary", methods=["GET"])
def get_summary():
    data = load_data()
    activities = data["activities"]

    today = datetime.now().date()
    week_start = today - timedelta(days=today.weekday())  # Monday

    def totals(entries):
        return {
            "steps": sum(a["steps"] for a in entries),
            "calories": sum(a["calories"] for a in entries),
            "duration": sum(a["duration"] for a in entries),
            "workouts": len(entries),
        }

    daily_entries = [a for a in activities if a["date"] == today.isoformat()]

    weekly_by_day = {}
    for i in range(7):
        day = week_start + timedelta(days=i)
        day_entries = [a for a in activities if a["date"] == day.isoformat()]
        weekly_by_day[day.isoformat()] = totals(day_entries)

    weekly_entries = [
        a for a in activities
        if week_start.isoformat() <= a["date"] <= (week_start + timedelta(days=6)).isoformat()
    ]

    return jsonify({
        "daily": totals(daily_entries),
        "weekly": totals(weekly_entries),
        "weekly_by_day": weekly_by_day,
        "goals": data["goals"],
    })


# ---------------------------------------------------------------------------
# BMI endpoint
# ---------------------------------------------------------------------------

@app.route("/api/bmi", methods=["POST"])
def calculate_bmi():
    payload = request.get_json(force=True) or {}
    try:
        height_cm = float(payload["height_cm"])
        weight_kg = float(payload["weight_kg"])
        if height_cm <= 0 or weight_kg <= 0:
            raise ValueError
    except (KeyError, ValueError, TypeError):
        return jsonify({"error": "Valid height_cm and weight_kg are required"}), 400

    height_m = height_cm / 100
    bmi = round(weight_kg / (height_m ** 2), 1)
    details = bmi_category_details(bmi)

    # remember the last-used profile values
    data = load_data()
    data["profile"]["height_cm"] = height_cm
    data["profile"]["weight_kg"] = weight_kg
    save_data(data)

    return jsonify({
        "bmi": bmi,
        **details,
    })


@app.route("/api/profile", methods=["GET"])
def get_profile():
    data = load_data()
    return jsonify(data["profile"])


# ---------------------------------------------------------------------------
# Suggestion library endpoints
# ---------------------------------------------------------------------------

@app.route("/api/suggestions/food", methods=["GET"])
def get_food_suggestions():
    return jsonify(FOOD_SUGGESTIONS)


@app.route("/api/suggestions/exercise", methods=["GET"])
def get_exercise_suggestions():
    return jsonify(EXERCISE_SUGGESTIONS)


# ---------------------------------------------------------------------------
# Frontend hosting
# ---------------------------------------------------------------------------

@app.route("/")
def serve_index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:filename>")
def serve_static(filename):
    return send_from_directory(FRONTEND_DIR, filename)


if __name__ == "__main__":
    ensure_data_file()
    app.run(debug=True, port=5000)