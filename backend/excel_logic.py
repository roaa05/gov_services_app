# -*- coding: utf-8 -*-
"""
وحدة تسجيل بيانات المستخدم مع تفاصيل حجزه في ملف Excel (.xlsx) محلي.
 
يستخدم مكتبة openpyxl لإنشاء ملف Excel حقيقي (تنسيق OOXML) بدلاً من CSV.
هذا يحل نهائياً كل مشاكل CSV مع Excel:
    - عدم تعرّف Excel على الفاصلة "," كفاصل أعمدة حسب إعدادات المنطقة
    - فقدان الترميز (UTF-8 BOM) عند فتح/تعديل الملف يدوياً
    - انكسار الحقول متعددة الأسطر إلى صفوف منفصلة
 
لا يتطلب أي إعداد خارجي — يُنشأ الملف تلقائياً عند أول حجز، ويُحدَّث
بإضافة صف جديد مع كل عملية تأكيد حجز.
 
يمكن تغيير مسار الملف عبر متغير البيئة:
    BOOKINGS_XLSX_PATH="/path/to/bookings.xlsx"   # اختياري، افتراضياً bookings.xlsx
    بجانب هذا الملف داخل مجلد backend/.
"""
 
import os
import datetime
import threading
 
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter
 
HEADER_ROW = [
    "التاريخ والوقت",
    "الاسم",
    "رقم الجوال",
    "رقم الهوية الوطنية",
    "تفاصيل الحجز",
]
 
SHEET_TITLE = "الحجوزات"
 
_DEFAULT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bookings.xlsx")
XLSX_PATH = os.getenv("BOOKINGS_XLSX_PATH", _DEFAULT_PATH)
 
# قفل بسيط لمنع تضارب الكتابة عند وصول عدة طلبات في نفس اللحظة
_write_lock = threading.Lock()
 
# عرض الأعمدة الافتراضي (بالحروف) لضمان قراءة مريحة للنص العربي
_COLUMN_WIDTHS = [20, 18, 16, 20, 70]
 
 
def _create_workbook_with_header():
    """ينشئ ملف Excel جديد مع صف العناوين المنسّق."""
    wb = Workbook()
    ws = wb.active
    ws.title = SHEET_TITLE
 
    # اتجاه الورقة من اليمين لليسار (مناسب للمحتوى العربي)
    ws.sheet_view.rightToLeft = True
 
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="1F6F43", end_color="1F6F43", fill_type="solid")
    header_alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
 
    for col_idx, header_text in enumerate(HEADER_ROW, start=1):
        cell = ws.cell(row=1, column=col_idx, value=header_text)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = header_alignment
 
    for col_idx, width in enumerate(_COLUMN_WIDTHS, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = width
 
    ws.freeze_panes = "A2"
    wb.save(XLSX_PATH)
 
 
def _ensure_workbook():
    """ينشئ ملف الإكسل مع صف العناوين إن لم يكن موجوداً بعد."""
    if not os.path.exists(XLSX_PATH):
        _create_workbook_with_header()
 
 
def append_booking_row(name: str, phone: str, national_id: str, ticket_details: str) -> None:
    """
    يضيف صفاً جديداً في ملف bookings.xlsx ببيانات المستخدم وتفاصيل حجزه.
    رقم الجوال ورقم الهوية يُكتبان كنص (Text) صراحةً لمنع Excel من حذف
    الأصفار الأولى أو تحويلها لأرقام مُنسّقة تلقائياً.
    """
    timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
 
    with _write_lock:
        _ensure_workbook()
        wb = load_workbook(XLSX_PATH)
        ws = wb[SHEET_TITLE] if SHEET_TITLE in wb.sheetnames else wb.active
 
        next_row = ws.max_row + 1
 
        row_values = [timestamp, name, phone, national_id, ticket_details]
        for col_idx, value in enumerate(row_values, start=1):
            cell = ws.cell(row=next_row, column=col_idx, value=value)
            # فرض تنسيق نصي على الجوال والهوية الوطنية لحفظ الأصفار الأولى
            if col_idx in (3, 4):
                cell.number_format = "@"
            if col_idx == 5:
                cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal="right")
            else:
                cell.alignment = Alignment(vertical="top", horizontal="right")
 
        # ارتفاع صف مناسب لعرض تفاصيل الحجز متعددة الأسطر
        ws.row_dimensions[next_row].height = 90
 
        wb.save(XLSX_PATH)
 