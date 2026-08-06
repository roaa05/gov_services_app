// ============================================================
// مساعد الخدمات الحكومية — منطق الواجهة الأمامية
// يتصل بخادم FastAPI الخلفي عبر نقطة النهاية POST /api/chat
// ============================================================

// إن تم تشغيل هذا الملف من نفس خادم FastAPI (uvicorn main:app)
// فإن المسار النسبي "/api/chat" يعمل مباشرة. إن تم فتح هذا الملف
// بشكل مستقل (بدون تقديمه من FastAPI)، غيّر القيمة أدناه إلى
// عنوان الخادم الكامل، مثل: "http://127.0.0.1:8000"
const API_BASE_URL = "";

const chatPanel = document.getElementById("chatPanel");
const composerForm = document.getElementById("composerForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const statusDot = document.getElementById("statusDot");
const statusLabel = document.getElementById("statusLabel");
const quickActions = document.getElementById("quickActions");

const WELCOME_TEXT =
  "مرحباً بك في مساعد الخدمات الحكومية ووكيل حجز المواعيد 🏛️\n" +
  "يمكنني مساعدتك في معرفة متطلبات الخدمات وحجز أقرب موعد متاح لك.\n\n" +
  "جرّب اختيار إحدى الخدمات أدناه، أو اكتب استفسارك مباشرة.";

// ------------------------------------------------------------
// أدوات مساعدة لتحويل نص Markdown-lite (من مخرجات الوكلاء) إلى HTML
// مع تفادي حقن أي وسوم HTML غير مرغوبة (escape أولاً).
// ------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function lightMarkdownToHtml(text) {
  let safe = escapeHtml(text);

  // عناوين ### ...
  safe = safe.replace(/^###\s?(.*)$/gm, "<h3>$1</h3>");

  // عريض **...**
  safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

  // تحويل الأسطر التي تبدأ بـ "- " إلى عناصر قائمة
  const lines = safe.split("\n");
  let html = "";
  let inList = false;

  for (const line of lines) {
    const isListItem = /^\-\s+/.test(line.trim());
    if (isListItem) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += `<li>${line.trim().replace(/^\-\s+/, "")}</li>`;
    } else {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
      if (line.trim().startsWith("<h3>")) {
        html += line;
      } else if (line.trim() === "") {
        html += "<br/>";
      } else {
        html += `<p style="margin:4px 0">${line}</p>`;
      }
    }
  }
  if (inList) html += "</ul>";

  return html;
}

// ------------------------------------------------------------
// كشف ما إذا كان رد الوكيل يمثل "تذكرة حجز نهائية" لعرضه بشكل
// مميز (بطاقة تذكرة) بدلاً من فقاعة محادثة عادية.
// ------------------------------------------------------------
function extractTicketDetails(text) {
  const refMatch = text.match(/رقم\s*(?:ال)?مرجع[:ي]?\s*[:\-]?\s*([A-Za-z0-9\-]+)/);
  if (!refMatch) return null;

  return {
    reference: refMatch[1].trim(),
    fullText: text,
  };
}

function renderTicketBubble(text) {
  const ticket = extractTicketDetails(text);
  const bodyHtml = lightMarkdownToHtml(text);

  const wrap = document.createElement("div");
  wrap.className = "msg-row assistant ticket-wrap";

  wrap.innerHTML = `
    <div class="avatar assistant">${agentIconSvg()}</div>
    <div class="ticket">
      <div class="ticket-header">
        <span class="ticket-title">🎫 تذكرة الحجز النهائية</span>
        ${ticket ? `<span class="ticket-badge">${escapeHtml(ticket.reference)}</span>` : ""}
      </div>
      <div class="ticket-body">${bodyHtml}</div>
    </div>
  `;
  return wrap;
}

// ------------------------------------------------------------
// أيقونات SVG بسيطة للمتحدثين (الوكيل / المستخدم)
// ------------------------------------------------------------
function agentIconSvg() {
  return `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2L21 7V9H3V7L12 2Z" fill="currentColor"/>
    <rect x="5" y="10.5" width="2.4" height="9" fill="currentColor"/>
    <rect x="10.8" y="10.5" width="2.4" height="9" fill="currentColor"/>
    <rect x="16.6" y="10.5" width="2.4" height="9" fill="currentColor"/>
    <rect x="3" y="20" width="18" height="2" fill="currentColor"/>
  </svg>`;
}

function userIconSvg() {
  return `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="8" r="4" fill="currentColor"/>
    <path d="M4 20C4 15.5817 7.58172 12 12 12C16.4183 12 20 15.5817 20 20H4Z" fill="currentColor"/>
  </svg>`;
}

// ------------------------------------------------------------
// إضافة رسالة عادية إلى المحادثة
// ------------------------------------------------------------
function addMessage(role, text) {
  if (role === "assistant" && extractTicketDetails(text)) {
    const ticketEl = renderTicketBubble(text);
    chatPanel.appendChild(ticketEl);
    scrollToBottom();
    return;
  }

  const row = document.createElement("div");
  row.className = `msg-row ${role}`;

  const avatar = document.createElement("div");
  avatar.className = `avatar ${role}`;
  avatar.innerHTML = role === "assistant" ? agentIconSvg() : userIconSvg();

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = role === "assistant" ? lightMarkdownToHtml(text) : escapeHtml(text);

  row.appendChild(avatar);
  row.appendChild(bubble);
  chatPanel.appendChild(row);
  scrollToBottom();
}

// ------------------------------------------------------------
// مؤشر الكتابة (أثناء انتظار رد الوكلاء)
// ------------------------------------------------------------
let typingRow = null;

function showTyping() {
  typingRow = document.createElement("div");
  typingRow.className = "msg-row assistant";
  typingRow.innerHTML = `
    <div class="avatar assistant">${agentIconSvg()}</div>
    <div class="bubble">
      <div class="typing-dots"><span></span><span></span><span></span></div>
    </div>
  `;
  chatPanel.appendChild(typingRow);
  scrollToBottom();

  statusDot.classList.add("busy");
  statusLabel.textContent = "الوكلاء يعملون على طلبك...";
}

function hideTyping() {
  if (typingRow) {
    typingRow.remove();
    typingRow = null;
  }
  statusDot.classList.remove("busy");
  statusLabel.textContent = "جاهز للمساعدة";
}

function scrollToBottom() {
  chatPanel.scrollTop = chatPanel.scrollHeight;
}

// ------------------------------------------------------------
// إرسال الرسالة إلى الخادم الخلفي (FastAPI)
// ------------------------------------------------------------
async function sendToServer(message) {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  if (!response.ok) {
    let detail = "";
    try {
      const errBody = await response.json();
      detail = errBody.detail || "";
    } catch (_) {
      /* تجاهل */
    }
    throw new Error(detail || `فشل الطلب برمز الحالة ${response.status}`);
  }

  const data = await response.json();
  return data.reply;
}

async function handleSend(message) {
  if (!message.trim()) return;

  addMessage("user", message.trim());
  messageInput.value = "";
  autoResizeTextarea();
  sendBtn.disabled = true;

  showTyping();
  try {
    const reply = await sendToServer(message.trim());
    hideTyping();
    addMessage("assistant", reply);
  } catch (err) {
    hideTyping();
    addMessage(
      "assistant",
      "⚠️ تعذر الاتصال بالخادم الخلفي. يرجى التأكد من أن خادم FastAPI يعمل، ثم المحاولة مرة أخرى.\n\nتفاصيل: " +
        err.message
    );
  } finally {
    sendBtn.disabled = false;
  }
}

// ------------------------------------------------------------
// أحداث الواجهة
// ------------------------------------------------------------
composerForm.addEventListener("submit", (e) => {
  e.preventDefault();
  handleSend(messageInput.value);
});

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSend(messageInput.value);
  }
});

function autoResizeTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + "px";
}
messageInput.addEventListener("input", autoResizeTextarea);

quickActions.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  const msg = chip.dataset.message;
  handleSend(msg);
});

// ------------------------------------------------------------
// رسالة الترحيب عند تحميل الصفحة
// ------------------------------------------------------------
window.addEventListener("DOMContentLoaded", () => {
  addMessage("assistant", WELCOME_TEXT);
});
