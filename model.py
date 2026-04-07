"""
chatbot/model.py
Core NLP logic for intent recognition and response generation.
Uses NLTK for tokenization/stemming + TF-IDF style keyword matching.
"""

import json
import os
import random
import re
import math
from collections import Counter

# ─── Simple translation mappings (Spanish support) ───────────────────────────
TRANSLATIONS_ES_TO_EN = {
    "hola": "hello",
    "gracias": "thank you",
    "ayuda": "help",
    "precio": "price",
    "precios": "pricing",
    "reembolso": "refund",
    "entrega": "delivery",
    "envío": "shipping",
    "contraseña": "password",
    "cuenta": "account",
    "aplicación": "app",
    "problema": "problem",
    "error": "error",
    "soporte": "support",
    "contacto": "contact",
    "seguridad": "security",
    "integración": "integration",
    "registrar": "register",
    "adios": "goodbye",
    "hasta luego": "bye",
    "no funciona": "not working",
    "cómo": "how",
    "qué": "what",
    "cuánto": "how much",
    "plan": "plan",
    "planes": "plans",
}

SPANISH_GREETINGS = {
    "hola", "buenos días", "buenas tardes", "buenas noches", "saludos"
}

# ─── Stemmer (lightweight, no NLTK dependency) ────────────────────────────────
class SimpleStemmer:
    """Lightweight suffix-stripping stemmer for English."""
    SUFFIXES = ["ing", "ed", "tion", "ness", "ment", "able", "ible", "er", "est", "ly", "s"]

    def stem(self, word: str) -> str:
        word = word.lower()
        for suffix in self.SUFFIXES:
            if word.endswith(suffix) and len(word) - len(suffix) >= 3:
                return word[: -len(suffix)]
        return word


class ChatbotModel:
    """
    Intent-based chatbot using TF-IDF cosine similarity for matching.
    Falls back to keyword scoring if similarity is too low.
    """

    def __init__(self, intents_path: str):
        self.stemmer = SimpleStemmer()
        self.intents = self._load_intents(intents_path)
        self.vocab, self.idf = self._build_idf()
        self.intent_vectors = self._vectorize_intents()

    # ── Data loading ──────────────────────────────────────────────────────────

    def _load_intents(self, path: str) -> list:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data["intents"]

    # ── Text preprocessing ────────────────────────────────────────────────────

    def _tokenize(self, text: str) -> list:
        """Lowercase, strip punctuation, tokenize, stem."""
        text = text.lower()
        text = re.sub(r"[^\w\s']", " ", text)
        tokens = text.split()
        stop_words = {
            "i", "me", "my", "we", "our", "you", "your", "it", "its",
            "the", "a", "an", "is", "are", "was", "were", "be", "been",
            "have", "has", "do", "does", "did", "will", "would", "can",
            "could", "should", "may", "might", "to", "of", "in", "on",
            "at", "by", "for", "with", "from", "up", "out", "so", "if",
            "or", "and", "but", "not", "no", "am",
        }
        return [self.stemmer.stem(t) for t in tokens if t not in stop_words and len(t) > 1]

    # ── TF-IDF machinery ──────────────────────────────────────────────────────

    def _build_idf(self):
        """Compute IDF weights across all intent patterns."""
        all_docs = []
        for intent in self.intents:
            combined = " ".join(intent["patterns"])
            all_docs.append(self._tokenize(combined))

        vocab = set(word for doc in all_docs for word in doc)
        N = len(all_docs)
        idf = {}
        for term in vocab:
            df = sum(1 for doc in all_docs if term in doc)
            idf[term] = math.log((N + 1) / (df + 1)) + 1  # smoothed
        return vocab, idf

    def _tfidf_vector(self, tokens: list) -> dict:
        """Compute TF-IDF vector for a token list."""
        tf = Counter(tokens)
        total = max(len(tokens), 1)
        return {term: (count / total) * self.idf.get(term, 1.0) for term, count in tf.items()}

    def _cosine_similarity(self, vec_a: dict, vec_b: dict) -> float:
        """Cosine similarity between two TF-IDF vectors."""
        common = set(vec_a) & set(vec_b)
        if not common:
            return 0.0
        dot = sum(vec_a[t] * vec_b[t] for t in common)
        norm_a = math.sqrt(sum(v ** 2 for v in vec_a.values()))
        norm_b = math.sqrt(sum(v ** 2 for v in vec_b.values()))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    def _vectorize_intents(self) -> list:
        """Pre-compute TF-IDF vectors for all intent pattern sets."""
        vectors = []
        for intent in self.intents:
            tokens = self._tokenize(" ".join(intent["patterns"]))
            vectors.append(self._tfidf_vector(tokens))
        return vectors

    # ── Language detection & translation ─────────────────────────────────────

    def _detect_language(self, text: str) -> str:
        """Simple Spanish detection via keyword lookup."""
        lower = text.lower()
        for word in lower.split():
            if word in TRANSLATIONS_ES_TO_EN:
                return "es"
        for phrase in SPANISH_GREETINGS:
            if phrase in lower:
                return "es"
        return "en"

    def _translate_to_english(self, text: str) -> str:
        """Translate Spanish keywords to English for intent matching."""
        lower = text.lower()
        for es, en in sorted(TRANSLATIONS_ES_TO_EN.items(), key=lambda x: -len(x[0])):
            lower = lower.replace(es, en)
        return lower

    # ── Intent prediction ─────────────────────────────────────────────────────

    def predict_intent(self, user_message: str) -> tuple[str, float]:
        """
        Returns (intent_tag, confidence_score).
        Uses cosine similarity; falls back to keyword overlap.
        """
        lang = self._detect_language(user_message)
        text = self._translate_to_english(user_message) if lang == "es" else user_message

        tokens = self._tokenize(text)
        if not tokens:
            return "unknown", 0.0

        query_vec = self._tfidf_vector(tokens)

        best_score = 0.0
        best_tag = "unknown"

        for idx, (intent, intent_vec) in enumerate(zip(self.intents, self.intent_vectors)):
            score = self._cosine_similarity(query_vec, intent_vec)
            if score > best_score:
                best_score = score
                best_tag = intent["tag"]

        # ── Boost via direct keyword overlap ──────────────────────────────────
        token_set = set(tokens)
        for intent in self.intents:
            pattern_tokens = set(self._tokenize(" ".join(intent["patterns"])))
            overlap = len(token_set & pattern_tokens)
            if overlap >= 2:
                boost = min(overlap * 0.15, 0.4)
                if intent["tag"] == best_tag:
                    best_score = min(best_score + boost, 1.0)

        return best_tag, best_score

    def get_response(self, user_message: str) -> dict:
        """
        Main entry point. Returns a dict with:
          - message (str)
          - intent (str)
          - confidence (float)
          - language (str)
        """
        lang = self._detect_language(user_message)
        tag, confidence = self.predict_intent(user_message)

        CONFIDENCE_THRESHOLD = 0.10  # below this → escalate to human

        if tag == "unknown" or confidence < CONFIDENCE_THRESHOLD:
            response_text = (
                "Lo siento, no entendí eso. Déjame conectarte con un agente humano. 🧑‍💼"
                if lang == "es"
                else "I'm sorry, I didn't quite understand that. Let me connect you to a human agent. 🧑‍💼"
            )
            return {
                "message": response_text,
                "intent": "fallback",
                "confidence": confidence,
                "language": lang,
                "escalated": True,
            }

        # Pick a random response for the matched intent
        for intent in self.intents:
            if intent["tag"] == tag:
                response_text = random.choice(intent["responses"])
                break
        else:
            response_text = "Let me connect you to a human agent. 🧑‍💼"

        # Spanish prefix for non-translated responses
        if lang == "es" and tag not in ("greeting", "goodbye", "thanks"):
            response_text = "🌐 [Traducción automática] " + response_text

        return {
            "message": response_text,
            "intent": tag,
            "confidence": round(confidence, 3),
            "language": lang,
            "escalated": False,
        }


# ─── Singleton instance ───────────────────────────────────────────────────────
_MODEL_INSTANCE: ChatbotModel | None = None


def get_model() -> ChatbotModel:
    """Return the singleton ChatbotModel, loading it on first call."""
    global _MODEL_INSTANCE
    if _MODEL_INSTANCE is None:
        intents_path = os.path.join(os.path.dirname(__file__), "intents.json")
        _MODEL_INSTANCE = ChatbotModel(intents_path)
    return _MODEL_INSTANCE
