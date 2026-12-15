"""Gera o Word (.docx) com as perguntas e respostas de uma revista."""
from datetime import datetime
from io import BytesIO

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor

GREEN = RGBColor(0x06, 0x41, 0x2C)
GRAY = RGBColor(0x64, 0x76, 0x6D)


def strip_magazine_prefix(title: str, magazine_name: str) -> str:
    prefix = f"{magazine_name} - "
    if title.lower().startswith(prefix.lower()):
        return title[len(prefix):].strip()
    return title.strip()


def build_magazine_docx(magazine_name: str, messages: list, categories: dict[int, str]) -> bytes:
    document = Document()
    normal = document.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)

    title = document.add_heading(f"Perguntas e respostas — {magazine_name}", level=0)
    for run in title.runs:
        run.font.color.rgb = GREEN

    info = document.add_paragraph()
    info_run = info.add_run(
        f"{len(messages)} resposta{'s' if len(messages) != 1 else ''} · "
        f"gerado em {datetime.now().strftime('%d/%m/%Y %H:%M')} pelo Future CRM"
    )
    info_run.font.color.rgb = GRAY
    info_run.font.size = Pt(9)

    if not messages:
        document.add_paragraph("Esta revista ainda não tem respostas cadastradas.")

    groups: dict[str, list] = {}
    for message in messages:
        groups.setdefault(categories.get(message.category_id, "Sem categoria"), []).append(message)

    number = 0
    for category in sorted(groups, key=str.lower):
        heading = document.add_heading(category, level=1)
        for run in heading.runs:
            run.font.color.rgb = GREEN
        items = sorted(groups[category], key=lambda item: strip_magazine_prefix(item.title, magazine_name).lower())
        for message in items:
            number += 1
            question = document.add_paragraph()
            question.paragraph_format.space_before = Pt(10)
            question.paragraph_format.keep_with_next = True
            q_run = question.add_run(f"{number}. {strip_magazine_prefix(message.title, magazine_name)}")
            q_run.bold = True
            q_run.font.size = Pt(12)

            for line in str(message.content or "").splitlines() or [""]:
                answer = document.add_paragraph(line)
                answer.paragraph_format.space_after = Pt(0)
                answer.paragraph_format.left_indent = Pt(14)
                answer.alignment = WD_ALIGN_PARAGRAPH.LEFT

    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()
