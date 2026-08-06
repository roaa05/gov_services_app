# مساعد الخدمات الحكومية ووكيل حجز المواعيد

تطبيق مكوّن من جزأين:

- **`backend/`** — خادم FastAPI يشغّل طاقم CrewAI (3 وكلاء + 3 مهام متسلسلة) ويعرض API بسيط.
- **`frontend/`** — واجهة مستخدم مستقلة بالكامل (HTML + CSS + JavaScript) تتصل بالخادم عبر `fetch`.

---

## 1) التثبيت

```bash
cd backend
pip install -r requirements.txt
```

## 2) ضبط مفتاح النموذج (LLM)

**خيار أ — مفتاح OpenAI مباشر:**
```bash
# Windows PowerShell
$env:OPENAI_API_KEY="sk-..."

# macOS / Linux
export OPENAI_API_KEY="sk-..."
```

**خيار ب — مفتاح OpenRouter:**
```bash
# Windows PowerShell
$env:OPENROUTER_API_KEY="sk-or-v1-..."

# macOS / Linux
export OPENROUTER_API_KEY="sk-or-v1-..."
```

## 3) تشغيل الخادم

```bash
cd backend
uvicorn main:app --reload
```

سيقوم الخادم تلقائياً بتقديم الواجهة الأمامية أيضاً. افتح المتصفح على:

```
http://127.0.0.1:8000
```

---

## هيكل المشروع

```
gov_services_app/
├── backend/
│   ├── main.py            # خادم FastAPI (نقاط النهاية + تقديم الواجهة)
│   ├── crew_logic.py       # الوكلاء، الأدوات، المهام (CrewAI)
│   └── requirements.txt
└── frontend/
    ├── index.html          # هيكل الصفحة
    ├── styles.css           # التصميم (هوية بصرية سعودية: أخضر + ذهبي + نقش السدو)
    └── script.js            # منطق المحادثة والاتصال بالـ API
```

## نقاط النهاية (API Endpoints)

| Method | Path          | الوصف                                  |
|--------|---------------|-----------------------------------------|
| GET    | `/api/health` | التحقق من أن الخادم يعمل                |
| POST   | `/api/chat`   | إرسال `{"message": "..."}` واستلام `{"reply": "..."}` |

## ملاحظات

- الواجهة الأمامية مستقلة تماماً عن Gradio ويمكن استضافتها على أي خادم ملفات ثابتة (Nginx، Netlify، إلخ)، طالما أن `API_BASE_URL` في `script.js` يشير إلى عنوان خادم FastAPI الصحيح.
- عند تشغيل الواجهة من نفس خادم FastAPI (كما هو مُعد افتراضياً)، لا حاجة لتعديل `API_BASE_URL`.
- إن أردت السماح فقط لنطاق معيّن بالاتصال بالـ API بدلاً من `allow_origins=["*"]`، عدّل ذلك في `backend/main.py`.
