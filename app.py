"""
app.py  –  SupportAI Chatbot Backend
Flask server exposing:
  GET  /          → serves the chat UI
  POST /chat      → processes user message, returns JSON response
  GET  /history   → returns last N messages from SQLite
  DELETE /history → clears chat history
"""

import os
import sqlite3
from datetime import datetime, timezone

from flask import Flask, g, jsonify, render_template, request
from chatbot.model import get_model

# ─── App setup ────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-prod")

DATABASE = os.path.join(os.path.dirname(__file__), "database.db")

# Pre-load the model at startup (avoids cold-start on first request)
chatbot_model = get_model()

# ─── Database helpers ─────────────────────────────────────────────────────────

def get_db() -> sqlite3.Connection:
    """Return a per-request SQLite connection stored in Flask's g object."""
    if "db" not in g:
        g.db = sqlite3.connect(DATABASE, detect_types=sqlite3.PARSE_DECLTYPES)
        g.db.row_factory = sqlite3.Row  # rows behave like dicts
    return g.db


@app.teardown_appcontext
def close_db(error=None):
    """Close the DB connection at the end of each request."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    """Create the messages table if it doesn't exist."""
    db = sqlite3.connect(DATABASE)
    db.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            role      TEXT    NOT NULL CHECK(role IN ('user', 'bot')),
            message   TEXT    NOT NULL,
            intent    TEXT,
            language  TEXT    DEFAULT 'en',
            timestamp TEXT    NOT NULL
        )
    """)
    db.commit()
    db.close()


def save_message(role: str, message: str, intent: str = None, language: str = "en"):
    """Persist a single chat message to SQLite."""
    db = get_db()
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    db.execute(
        "INSERT INTO messages (role, message, intent, language, timestamp) VALUES (?, ?, ?, ?, ?)",
        (role, message, intent, language, ts),
    )
    db.commit()


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    """Serve the single-page chat UI."""
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():
    """
    POST /chat
    Body (JSON): { "message": "user text here" }
    Returns JSON: {
        "response": "bot reply",
        "intent": "detected_intent",
        "confidence": 0.87,
        "language": "en",
        "escalated": false,
        "timestamp": "14:32:05"
    }
    """
    data = request.get_json(silent=True)
    if not data or not data.get("message", "").strip():
        return jsonify({"error": "Empty message"}), 400

    user_message = data["message"].strip()

    # ── Save user message ──────────────────────────────────────────────────────
    save_message("user", user_message)

    # ── Get bot response ───────────────────────────────────────────────────────
    result = chatbot_model.get_response(user_message)

    # ── Save bot response ──────────────────────────────────────────────────────
    save_message(
        "bot",
        result["message"],
        intent=result.get("intent"),
        language=result.get("language", "en"),
    )

    # ── Build response payload ─────────────────────────────────────────────────
    timestamp = datetime.now().strftime("%H:%M")
    return jsonify(
        {
            "response": result["message"],
            "intent": result.get("intent"),
            "confidence": result.get("confidence"),
            "language": result.get("language", "en"),
            "escalated": result.get("escalated", False),
            "timestamp": timestamp,
        }
    )


@app.route("/history", methods=["GET"])
def history():
    """
    GET /history?limit=50
    Returns the last N chat messages from the database.
    """
    limit = min(int(request.args.get("limit", 50)), 200)
    db = get_db()
    rows = db.execute(
        "SELECT role, message, intent, language, timestamp FROM messages ORDER BY id DESC LIMIT ?",
        (limit,),
    ).fetchall()
    messages = [dict(row) for row in reversed(rows)]
    return jsonify({"messages": messages, "count": len(messages)})


@app.route("/history", methods=["DELETE"])
def clear_history():
    """DELETE /history – wipe all stored messages."""
    db = get_db()
    db.execute("DELETE FROM messages")
    db.commit()
    return jsonify({"success": True, "message": "Chat history cleared."})


@app.route("/health")
def health():
    """Simple health-check endpoint."""
    return jsonify({"status": "ok", "model_loaded": chatbot_model is not None})


# ─── Entry point ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    init_db()  # ensure table exists
    print("🤖  SupportAI Chatbot server starting...")
    print("🌐  Open: http://127.0.0.1:5000")
    app.run(debug=True, host="0.0.0.0", port=5000)
