# -*- coding: utf-8 -*-
"""
خادم FastAPI لمساعد الخدمات الحكومية ووكيل حجز المواعيد.

يوفر:
- نقطة نهاية POST /api/chat لإرسال رسالة المستخدم واستلام رد الوكلاء.
- نقطة نهاية GET /api/health للتحقق من عمل الخادم.
- تقديم ملفات الواجهة الأمامية (frontend/) مباشرة على المسار الجذري "/".

التشغيل:
    pip install -r requirements.txt
    uvicorn main:app --reload

ثم افتح المتصفح على: http://127.0.0.1:8000
"""

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from crew_logic import run_government_services_crew

app = FastAPI(
    title="واجهة برمجة مساعد الخدمات الحكومية",
    description="خدمة API خلفية تشغّل طاقم CrewAI للرد على استفسارات الخدمات الحكومية وحجز المواعيد.",
    version="1.0.0",
)

# السماح بالاتصال من الواجهة الأمامية (بما في ذلك عند فتحها من ملف محلي أو منفذ مختلف)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="استفسار المستخدم باللغة العربية")


class ChatResponse(BaseModel):
    reply: str


@app.get("/api/health")
def health_check():
    """نقطة تحقق بسيطة من أن الخادم يعمل."""
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    """
    يستقبل رسالة المستخدم، يشغّل طاقم CrewAI (الوكلاء الثلاثة والمهام المتسلسلة)،
    ويعيد الرد النهائي باللغة العربية.
    """
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="الرسالة فارغة، يرجى كتابة استفسار.")

    reply = run_government_services_crew(message)
    return ChatResponse(reply=reply)


# تقديم ملفات الواجهة الأمامية (index.html, styles.css, script.js) من مجلد frontend
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
if os.path.isdir(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
