# SupportAI Chatbot 🤖

A fully working AI-powered customer support chatbot built with:
- **Backend**: Python 3.10+ · Flask 3
- **Frontend**: Vanilla HTML / CSS / JavaScript (no frameworks)
- **NLP**: Custom TF-IDF intent engine (zero external ML dependencies)
- **Database**: SQLite (auto-created on first run)

---

## 📁 Project Structure

```
project/
├── app.py                  ← Flask server (routes: /, /chat, /history)
├── requirements.txt        ← pip dependencies (just Flask!)
├── database.db             ← SQLite DB (auto-created)
├── templates/
│   └── index.html          ← Chat UI template
├── static/
│   ├── style.css           ← Styling (dark space theme)
│   └── script.js           ← Frontend JS (send/receive/render)
└── chatbot/
    ├── __init__.py
    ├── intents.json        ← 13 intents with patterns & responses
    └── model.py            ← TF-IDF NLP engine + language detection
```

---

## 🚀 Setup & Run (VS Code)

### Step 1 — Prerequisites
- Python 3.10 or newer installed
- VS Code with the Python extension

### Step 2 — Open project in VS Code
```
File → Open Folder → select the `project/` folder
```

### Step 3 — Create a virtual environment
Open the integrated terminal (`Ctrl + \``) and run:

```bash
# Create virtual environment
python -m venv venv

# Activate it
# Windows:
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate
```

### Step 4 — Install dependencies
```bash
pip install -r requirements.txt
```
That installs only **Flask**. No NLTK, no spaCy, no PyTorch — the NLP engine is pure Python.

### Step 5 — Run the server
```bash
python app.py
```

You should see:
```
🤖  SupportAI Chatbot server starting...
🌐  Open: http://127.0.0.1:5000
 * Running on http://0.0.0.0:5000
```

### Step 6 — Open in browser
Navigate to: **http://127.0.0.1:5000**

---

## 💬 Supported Intents (13 total)

| Intent | Trigger keywords |
|---|---|
| greeting | hi, hello, hey |
| goodbye | bye, exit, that's all |
| pricing | price, cost, plan, subscription |
| refund | refund, money back, cancel |
| delivery | shipping, track, order status |
| login_issue | forgot password, can't login |
| app_not_working | crash, bug, not loading |
| product_info | features, what do you offer |
| contact_support | talk to human, phone number |
| account_setup | sign up, register, getting started |
| data_security | gdpr, encryption, privacy |
| integration | api, webhook, slack, zapier |
| thanks | thank you, awesome |

---

## 🌐 Multi-language Support

The bot auto-detects **Spanish** input via keyword mapping:
- `hola` → hello  
- `precio` → pricing  
- `reembolso` → refund  
- …and 20+ other Spanish → English mappings

Detected language is shown in the top-right badge (🇬🇧 EN / 🇪🇸 ES).

---

## 🛠️ API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | / | Chat UI |
| POST | /chat | Send message, get bot response |
| GET | /history | Retrieve last 50 messages |
| DELETE | /history | Clear all chat history |
| GET | /health | Server health check |

### POST /chat — Example

**Request:**
```json
{ "message": "What are your pricing plans?" }
```

**Response:**
```json
{
  "response": "We offer three plans:\n\n💰 Basic – $9/month...",
  "intent": "pricing",
  "confidence": 0.87,
  "language": "en",
  "escalated": false,
  "timestamp": "14:32"
}
```

---

## ✨ Features

- ⚡ **Instant responses** with typing animation (700–1600ms delay)
- 🧠 **TF-IDF intent matching** with cosine similarity
- 💬 **13 intents** covering common support scenarios
- 🌍 **Spanish language detection** + auto-translation for matching
- 🗄️ **SQLite** chat history persistence
- 📱 **Responsive** design (works on mobile)
- 🎨 **Quick topic chips** for common questions
- ⏰ **Timestamps** on every message
- 🤖 **Bot avatar** with online indicator
- 🗑️ **Clear chat history** button

---

## 🔧 Customisation

**Add a new intent** — edit `chatbot/intents.json`:
```json
{
  "tag": "warranty",
  "patterns": ["warranty", "guarantee", "how long", "coverage"],
  "responses": ["Our products come with a 2-year warranty! ..."]
}
```
Restart the server and the new intent is live instantly.

**Adjust confidence threshold** — in `chatbot/model.py`:
```python
CONFIDENCE_THRESHOLD = 0.10  # lower = more permissive
```
