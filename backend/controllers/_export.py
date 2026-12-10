# controllers/_export.py
"""Exportación CSV / XLSX (r3) con identidad Weirdo Comics."""
import csv
import io
from datetime import datetime
from typing import Any, Sequence

MARCA = "Weirdo Comics"
COLOR_PRIMARIO = "EAF0F8"   # azul suave (cabecera de tabla)
COLOR_OSCURO = "2F5A8F"     # azul de marca (#2f5a8f)


def _plano(v: Any) -> Any:
    if hasattr(v, "quantize"):
        return float(v)
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d %H:%M")
    return "" if v is None else v


def build_csv(headers: Sequence[str], rows: Sequence[Sequence[Any]]) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(headers)
    for r in rows:
        w.writerow([_plano(c) for c in r])
    return ("﻿" + buf.getvalue()).encode("utf-8")  # BOM: Excel respeta acentos


def build_xlsx(title: str, headers: Sequence[str], rows: Sequence[Sequence[Any]], subtitle: str = "") -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    wb = Workbook()
    ws = wb.active
    ws.title = title[:31]
    ncols = max(len(headers), 1)
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
    ws["A1"] = f"{MARCA} — {title}"
    ws["A1"].font = Font(bold=True, size=14, color="FFFFFF")
    ws["A1"].fill = PatternFill("solid", fgColor=COLOR_OSCURO)
    ws["A1"].alignment = Alignment(horizontal="left", vertical="center")
    ws.row_dimensions[1].height = 26
    ws["A2"] = subtitle or f"Generado: {datetime.now():%Y-%m-%d %H:%M}"
    ws["A2"].font = Font(italic=True, color="666666")
    for c, h in enumerate(headers, start=1):
        cell = ws.cell(row=4, column=c, value=h)
        cell.font = Font(bold=True, color=COLOR_OSCURO)
        cell.fill = PatternFill("solid", fgColor=COLOR_PRIMARIO)
    for r, row in enumerate(rows, start=5):
        for c, v in enumerate(row, start=1):
            ws.cell(row=r, column=c, value=_plano(v))
    for c in range(1, ncols + 1):
        largo = max([len(str(headers[c - 1]))] + [len(str(_plano(r[c - 1]))) for r in rows[:200]] or [10])
        ws.column_dimensions[get_column_letter(c)].width = min(max(largo + 2, 10), 48)
    ws.freeze_panes = "A5"
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


MIME = {
    "csv": "text/csv; charset=utf-8",
    "xls": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


def build_export(formato: str, title: str, headers, rows, subtitle: str = "") -> tuple[bytes, str, str]:
    """Devuelve (bytes, mimetype, extensión). formato: 'csv' | 'xls' (se genera .xlsx)."""
    if formato == "csv":
        return build_csv(headers, rows), MIME["csv"], "csv"
    return build_xlsx(title, headers, rows, subtitle), MIME["xls"], "xlsx"
