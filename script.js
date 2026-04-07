/**
 * script.js  –  SupportAI Chatbot Frontend
 * Handles: sending messages, rendering bubbles, typing animation,
 *          auto-resize textarea, quick chips, clear history.
 */

/* ── DOM references ─────────────────────────────────────────── */
const messagesArea   = document.getElementById('messagesArea');
const messageInput   = document.getElementById('messageInput');
const sendBtn        = document.getElementById('sendBtn');
const typingIndicator= document.getElementById('typingIndicator');
const charCount      = document.getElementById('charCount');
const langBadge      = document.getElementById('langBadge');
const agentStatus    = document.getElementById('agentStatus');
const clearHistoryBtn= document.getElementById('clearHistoryBtn');
const msgCountLabel  = document.getElementById('msgCountLabel');

/* ── State ──────────────────────────────────────────────────── */
let messageCount = 0;  // counts sent messages (for footer label)
let isSending    = false;

/* ── Language flag map ─────────────────────────────────────── */
const LANG_FLAGS = { en: '🇬🇧 EN', es: '🇪🇸 ES', fr: '🇫🇷 FR' };

/* ══════════════════════════════════════════════════════════════
   RENDERING HELPERS
══════════════════════════════════════════════════════════════ */

/** Format a Date object into HH:MM */
function formatTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Lightweight Markdown renderer for bold (**text**) and list items.
 * Keeps output safe (no eval / innerHTML from user input).
 */
function renderMarkdown(text) {
  // Escape HTML from user-supplied text before rendering bot messages
  const safe = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return safe
    // Bold: **text**
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // Numbered list: "1️⃣ text" or "1. text"
    .replace(/^(\d+[.️⃣]+\s)/gm, '<span class="list-marker">$1</span>')
    // Line breaks
    .replace(/\n/g, '<br/>');
}

/**
 * Append a message group (avatar + bubble(s) + timestamp) to the chat area.
 * @param {string} role      - 'user' | 'bot'
 * @param {string} text      - message content
 * @param {object} meta      - { intent, confidence, language, escalated }
 * @param {Date}   timestamp
 */
function appendMessage(role, text, meta = {}, timestamp = new Date()) {
  const group = document.createElement('div');
  group.className = `message-group message-group--${role}`;

  // ── Avatar (only for bot) ──────────────────────────────────
  if (role === 'bot') {
    const avatar = document.createElement('div');
    avatar.className = 'avatar avatar--sm avatar--bot';
    avatar.innerHTML = `
      <svg viewBox="0 0 36 36" fill="none">
        <circle cx="18" cy="18" r="18" fill="url(#ag_${Date.now()})"/>
        <rect x="10" y="12" width="16" height="12" rx="3" fill="white" opacity="0.9"/>
        <circle cx="15" cy="18" r="1.5" fill="#6366f1"/>
        <circle cx="21" cy="18" r="1.5" fill="#6366f1"/>
        <defs>
          <linearGradient id="ag_${Date.now()}" x1="0" y1="0" x2="36" y2="36">
            <stop stop-color="#6366f1"/>
            <stop offset="1" stop-color="#8b5cf6"/>
          </linearGradient>
        </defs>
      </svg>`;
    group.appendChild(avatar);
  }

  // ── Bubble stack ───────────────────────────────────────────
  const stack = document.createElement('div');
  stack.className = 'bubble-stack';

  const bubble = document.createElement('div');
  bubble.className = `bubble bubble--${role}`;
  if (meta.escalated) bubble.classList.add('bubble--escalated');

  // Use safe markdown rendering for bot, plain text for user
  if (role === 'bot') {
    bubble.innerHTML = renderMarkdown(text);
  } else {
    bubble.textContent = text;
  }
  stack.appendChild(bubble);

  // ── Intent tag (bot only, if detected) ────────────────────
  if (role === 'bot' && meta.intent && meta.intent !== 'fallback') {
    const tag = document.createElement('span');
    tag.className = 'intent-tag';
    const pct = Math.round((meta.confidence || 0) * 100);
    tag.textContent = `#${meta.intent}  ${pct}%`;
    stack.appendChild(tag);
  }

  // ── Timestamp ──────────────────────────────────────────────
  const timeEl = document.createElement('span');
  timeEl.className = 'msg-time';
  timeEl.textContent = formatTime(timestamp);
  stack.appendChild(timeEl);

  group.appendChild(stack);
  messagesArea.appendChild(group);
  scrollToBottom();

  // Update message counter
  messageCount++;
  msgCountLabel.textContent = `${messageCount} message${messageCount !== 1 ? 's' : ''}`;
}

/** Scroll the messages area to the very bottom. */
function scrollToBottom() {
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

/* ══════════════════════════════════════════════════════════════
   TYPING INDICATOR
══════════════════════════════════════════════════════════════ */

function showTyping() {
  typingIndicator.classList.add('visible');
  typingIndicator.setAttribute('aria-hidden', 'false');
  agentStatus.textContent = 'Typing…';
  scrollToBottom();
}

function hideTyping() {
  typingIndicator.classList.remove('visible');
  typingIndicator.setAttribute('aria-hidden', 'true');
  agentStatus.textContent = 'Online · Typically replies instantly';
}

/* ══════════════════════════════════════════════════════════════
   SEND MESSAGE
══════════════════════════════════════════════════════════════ */

async function sendMessage(text) {
  if (!text || !text.trim() || isSending) return;
  text = text.trim();

  isSending = true;
  sendBtn.disabled = true;

  // Show user bubble immediately
  appendMessage('user', text);

  // Clear input
  messageInput.value = '';
  messageInput.style.height = 'auto';
  charCount.textContent = '0/500';
  charCount.classList.remove('warning');

  // Typing delay: randomise between 700ms – 1600ms for realism
  const typingDelay = 700 + Math.random() * 900;
  showTyping();

  try {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();

    // Keep typing indicator visible for the randomised delay
    await new Promise(r => setTimeout(r, typingDelay));
    hideTyping();

    // Update language badge
    const lang = data.language || 'en';
    langBadge.textContent = LANG_FLAGS[lang] || `🌐 ${lang.toUpperCase()}`;

    // Render bot response
    appendMessage('bot', data.response, {
      intent:     data.intent,
      confidence: data.confidence,
      language:   data.language,
      escalated:  data.escalated,
    });

    // If escalated to human, add extra visual cue after a short pause
    if (data.escalated) {
      setTimeout(() => {
        appendMessage('bot',
          '🧑‍💼 Connecting you to a support agent… Please hold for a moment.',
          { intent: 'system' }
        );
      }, 1200);
    }

  } catch (err) {
    hideTyping();
    appendMessage('bot',
      '⚠️ Oops! Something went wrong on my end. Please try again or contact support directly.',
      { escalated: true }
    );
    console.error('Chat error:', err);
  } finally {
    isSending = false;
    updateSendButton();
    messageInput.focus();
  }
}

/* ══════════════════════════════════════════════════════════════
   INPUT HANDLING
══════════════════════════════════════════════════════════════ */

/** Enable/disable the send button based on input content. */
function updateSendButton() {
  sendBtn.disabled = !messageInput.value.trim() || isSending;
}

/** Auto-grow textarea up to max-height. */
function autoResize() {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 130) + 'px';
}

// Input events
messageInput.addEventListener('input', () => {
  autoResize();
  updateSendButton();

  const len = messageInput.value.length;
  charCount.textContent = `${len}/500`;
  charCount.classList.toggle('warning', len > 400);
});

// Enter = send, Shift+Enter = newline
messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(messageInput.value);
  }
});

// Send button click
sendBtn.addEventListener('click', () => sendMessage(messageInput.value));

/* ══════════════════════════════════════════════════════════════
   QUICK TOPIC CHIPS
══════════════════════════════════════════════════════════════ */

// Delegate click events on topic chips (they exist on load + could be added later)
messagesArea.addEventListener('click', (e) => {
  const chip = e.target.closest('.topic-chip');
  if (chip) {
    const msg = chip.dataset.msg;
    if (msg) sendMessage(msg);
  }
});

/* ══════════════════════════════════════════════════════════════
   CLEAR HISTORY
══════════════════════════════════════════════════════════════ */

clearHistoryBtn.addEventListener('click', async () => {
  if (!confirm('Clear all chat history? This cannot be undone.')) return;

  try {
    await fetch('/history', { method: 'DELETE' });
  } catch (_) { /* non-critical */ }

  // Remove all dynamically added message groups (keep welcome group)
  const groups = messagesArea.querySelectorAll('.message-group:not(#welcomeGroup)');
  groups.forEach(g => g.remove());

  messageCount = 0;
  msgCountLabel.textContent = '0 messages';
  langBadge.textContent = '🇬🇧 EN';
});

/* ══════════════════════════════════════════════════════════════
   INIT
══════════════════════════════════════════════════════════════ */

// Focus input on load
window.addEventListener('load', () => {
  messageInput.focus();
  scrollToBottom();
});
