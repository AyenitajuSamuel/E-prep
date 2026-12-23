#!/usr/bin/env python3
"""Build the iWanPass student quick-start PDF from the carousel artwork."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import cairo
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public" / "carousel"
OUTPUT = ROOT / "docs" / "iwanpass-user-guide.pdf"
PAGE_W, PAGE_H = 595.28, 841.89  # A4, points

NAVY = "#172947"
BLUE = "#2E69BF"
GREEN = "#0B6245"
GOLD = "#F3B13F"
PURPLE = "#5734C0"
PAPER = "#F7F9FC"
WHITE = "#FFFFFF"
INK = "#172947"
MUTED = "#60718B"
PALE_BLUE = "#EAF2FC"
PALE_GREEN = "#E8F4EE"
PALE_GOLD = "#FFF4DF"

FONT = "DejaVu Sans"
FONT_PATHS = {
    (False, False): "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    (True, False): "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
}


def color(value: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    value = value.lstrip("#")
    return (int(value[0:2], 16) / 255, int(value[2:4], 16) / 255, int(value[4:6], 16) / 255, alpha)


def fill(c: cairo.Context, value: str, alpha: float = 1.0) -> None:
    c.set_source_rgba(*color(value, alpha))


def set_font(c: cairo.Context, size: float, bold: bool = False) -> None:
    c.select_font_face(FONT, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size * 1.08)


def rounded_rect(c: cairo.Context, x: float, y: float, w: float, h: float, radius: float,
                 fill_color: str | None, stroke_color: str | None = None,
                 line_width: float = 1, fill_alpha: float = 1) -> None:
    # Use square-corner panels throughout the guide.
    r = 0
    c.new_path()
    c.rectangle(x, y, w, h)
    if fill_color:
        fill(c, fill_color, fill_alpha)
        if stroke_color:
            c.fill_preserve()
        else:
            c.fill()
    if stroke_color:
        fill(c, stroke_color)
        c.set_line_width(line_width)
        c.stroke()


def draw_text(c: cairo.Context, x: float, y: float, text: str, size: float,
              text_color: str, bold: bool = False, alpha: float = 1) -> float:
    set_font(c, size, bold)
    fill(c, text_color, alpha)
    c.move_to(x, y)
    c.show_text(text)
    return c.text_extents(text).x_advance


def text_width(c: cairo.Context, text: str, size: float, bold: bool = False) -> float:
    set_font(c, size, bold)
    return c.text_extents(text).x_advance


def paragraph(c: cairo.Context, x: float, y: float, text: str, width: float,
              size: float = 11, text_color: str = MUTED, bold: bool = False,
              leading: float | None = None) -> float:
    line_height = leading or size * 1.45
    set_font(c, size, bold)
    lines: list[str] = []
    for paragraph_text in text.split("\n"):
        if not paragraph_text:
            lines.append("")
            continue
        line = ""
        for word in paragraph_text.split():
            candidate = f"{line} {word}".strip()
            if line and c.text_extents(candidate).x_advance > width:
                lines.append(line)
                line = word
            else:
                line = candidate
        if line:
            lines.append(line)
    baseline = y + size
    for line in lines:
        if line:
            draw_text(c, x, baseline, line, size, text_color, bold)
        baseline += line_height
    return baseline - y


def label(c: cairo.Context, x: float, y: float, text: str, text_color: str,
          bg: str | None = None, border: str | None = None, size: float = 7.2,
          pad_x: float = 9, pad_y: float = 5) -> float:
    tw = text_width(c, text, size, True)
    h = size + pad_y * 2
    w = tw + pad_x * 2
    rounded_rect(c, x, y, w, h, 0, bg, border, 0.8)
    draw_text(c, x + pad_x, y + pad_y + size * 0.82, text, size, text_color, True)
    return w


def alpha_crop(source: Path, cache: Path) -> Path:
    target = cache / f"{source.stem}-crop.png"
    if target.exists():
        return target
    with Image.open(source) as im:
        im = im.convert("RGBA")
        alpha = im.getchannel("A")
        bbox = alpha.getbbox()
        if bbox:
            im = im.crop(bbox)
        im.save(target, optimize=True)
    return target


def draw_image(c: cairo.Context, path: Path, x: float, y: float, w: float, h: float,
               cache: Path) -> None:
    surface = cairo.ImageSurface.create_from_png(str(alpha_crop(path, cache)))
    iw, ih = surface.get_width(), surface.get_height()
    scale = min(w / iw, h / ih)
    dw, dh = iw * scale, ih * scale
    c.save()
    c.translate(x + (w - dw) / 2, y + (h - dh) / 2)
    c.scale(scale, scale)
    c.set_source_surface(surface, 0, 0)
    c.paint()
    c.restore()


def circle(c: cairo.Context, x: float, y: float, radius: float, fill_color: str,
           alpha: float = 1, stroke: str | None = None, line_width: float = 1) -> None:
    c.new_path()
    c.arc(x, y, radius, 0, 6.28318530718)
    if fill_color:
        fill(c, fill_color, alpha)
        if stroke:
            c.fill_preserve()
        else:
            c.fill()
    if stroke:
        fill(c, stroke)
        c.set_line_width(line_width)
        c.stroke()


def page_bg(c: cairo.Context, value: str) -> None:
    fill(c, value)
    c.rectangle(0, 0, PAGE_W, PAGE_H)
    c.fill()


def page_header(c: cairo.Context, dark: bool = False,
                accent: str | None = None) -> None:
    primary = accent or (GOLD if dark else BLUE)
    draw_text(c, 42, 47, "iWanPass", 15.5, primary, True)
    fill(c, WHITE if dark else "#DCE5F1", .46 if dark else 1)
    c.set_line_width(.7)
    c.move_to(42, 61)
    c.line_to(PAGE_W - 42, 61)
    c.stroke()


def page_footer(c: cairo.Context, page: int, dark: bool = False) -> None:
    fg = "#DDE7F5" if dark else "#73839A"
    page_text = str(page)
    draw_text(c, PAGE_W - 42 - text_width(c, page_text, 8), 824, page_text, 8, fg)


def numbered_step(c: cairo.Context, x: float, y: float, n: int, title: str,
                  detail: str, width: float, dark: bool = False,
                  accent: str | None = None) -> float:
    fg = WHITE if dark else NAVY
    secondary = "#DFE9F7" if dark else MUTED
    number_color = accent or (GOLD if dark else BLUE)
    draw_text(c, x, y + 15, str(n), 8.5, number_color, True)
    draw_text(c, x + 21, y + 10, title, 10.2, fg, True)
    used = paragraph(c, x + 21, y + 15, detail, width - 23, 8.5, secondary, leading=11.5)
    return max(34, used + 12)


def page_one(c: cairo.Context, cache: Path) -> None:
    page_bg(c, NAVY)
    draw_text(c, 42, 57, "iWanPass", 20, GOLD, True)
    draw_text(c, 42, 88, "Quick Guide", 18, WHITE, True)
    draw_text(c, 42, 190, "A student guide", 32, WHITE, True)
    draw_text(c, 42, 232, "to exam practice", 30, GOLD, True)
    paragraph(c, 44, 254,
              "A guide to finding past questions, making quizzes from topics or PDFs, asking the AI Tutor, and reviewing your results.",
              265, 11.5, "#E0E8F4", leading=17)
    # Carousel hook art: paper and learner create a broad, distinctive cover image.
    draw_image(c, ART / "iwanpass-slide-01-hook.png", 112, 348, 455, 438, cache)
    page_footer(c, 1, dark=True)


def page_two(c: cairo.Context, cache: Path) -> None:
    page_bg(c, PAPER)
    page_header(c)
    draw_text(c, 42, 135, "Study options", 26, NAVY, True)
    paragraph(c, 42, 164, "Use past questions for a specific exam, or build new questions from a topic or your notes.", 470, 10.5, MUTED)

    cards = [
        ("Past questions", "Choose an exam, subject and year to practise with exam questions.",
         "PAID PLAN FOR THAT EXAM", "iwanpass-slide-02-past-questions.png", BLUE),
        ("Topic or PDF quiz", "Choose a study topic or upload notes as a PDF. Make a set of up to 30 questions.",
         "TRIAL OR PAID PLAN", "iwanpass-slide-03-topic-quiz.png", GREEN),
        ("AI Tutor", "Ask it to explain a topic, work through an example, or give you a question.",
         "ANY PAID EXAM PLAN", "iwanpass-slide-04-ai-tutor.png", "#A46A00"),
    ]
    for i, (title, desc, access, img, accent) in enumerate(cards):
        y = 211 + i * 177
        rounded_rect(c, 42, y, 511, 157, 0, WHITE, "#E2EAF5", .8)
        draw_text(c, 67, y + 37, title, 14, NAVY, True)
        paragraph(c, 67, y + 48, desc, 309, 9.3, MUTED, leading=13.2)
        label(c, 67, y + 111, access, accent, PALE_BLUE if i == 0 else PALE_GREEN if i == 1 else PALE_GOLD, size=6.4, pad_x=8, pad_y=4)
        draw_image(c, ART / img, 412, y + 12, 123, 132, cache)

    draw_text(c, 42, 777, "After a quiz, review missed answers before choosing another set.", 10, NAVY, True)
    page_footer(c, 2)


def page_three(c: cairo.Context, cache: Path) -> None:
    page_bg(c, BLUE)
    page_header(c, dark=True, accent="#DCEBFF")
    label(c, 42, 89, "PAST QUESTIONS", "#1E4E90", "#DCEBFF", size=7.2)
    draw_text(c, 42, 150, "Work through", 28, WHITE, True)
    draw_text(c, 42, 183, "past questions.", 28, WHITE, True)
    paragraph(c, 42, 202, "Choose a paper from the exam you are preparing for. Subjects and years depend on the available question sets.", 299, 10.2, "#E5EEFC", leading=14.5)

    y = 286
    for n, title, detail in [
        (1, "Choose an exam", "Common Entrance, Junior WAEC, WAEC, NECO or JAMB."),
        (2, "Pick a subject", "Options depend on the exam and available questions."),
        (3, "Select a year", "For Common Entrance, choose a sample set."),
        (4, "Answer and submit", "Move through the set, then check your score."),
    ]:
        y += numbered_step(c, 42, y, n, title, detail, 294, dark=True, accent="#DCEBFF")

    draw_image(c, ART / "iwanpass-slide-02-past-questions.png", 300, 292, 270, 405, cache)
    rounded_rect(c, 42, 668, 511, 105, 14, WHITE, fill_alpha=.96)
    label(c, 58, 682, "ACCESS NOTE", BLUE, PALE_BLUE, size=6.6)
    draw_text(c, 58, 719, "Past questions require a paid exam plan.", 11, NAVY, True)
    paragraph(c, 58, 726, "A single-exam plan covers that exam. The WAEC + JAMB bundle covers both.", 474, 8.7, MUTED, leading=12)
    page_footer(c, 3, dark=True)


def page_four(c: cairo.Context, cache: Path) -> None:
    page_bg(c, GREEN)
    page_header(c, dark=True, accent="#CDEEDD")
    label(c, 42, 89, "TOPIC + PDF QUIZZES", GREEN, "#CDEEDD", size=7.2)
    draw_text(c, 42, 150, "Make a quiz from", 28, WHITE, True)
    draw_text(c, 42, 183, "a topic or PDF.", 28, WHITE, True)
    paragraph(c, 42, 203, "Choose a listed study topic or upload a readable PDF of your notes.", 298, 10.3, "#E4F2EB", leading=15)
    y = 298
    for n, title, detail in [
        (1, "Choose a source", "Select Build from a topic or Use a PDF."),
        (2, "Add your material", "Choose a topic or upload a file. Wait for the PDF to finish preparing."),
        (3, "Set a question count", "Choose 1–30 questions, then start the quiz."),
    ]:
        y += numbered_step(c, 42, y, n, title, detail, 296, dark=True, accent="#CDEEDD")
    draw_image(c, ART / "iwanpass-slide-03-topic-quiz.png", 292, 282, 278, 395, cache)
    rounded_rect(c, 42, 660, 511, 114, 14, "#F1F8F3")
    label(c, 58, 675, "INCLUDED", GREEN, PALE_GREEN, size=6.7)
    draw_text(c, 58, 711, "Available in the 3-day trial", 11, NAVY, True)
    paragraph(c, 58, 719, "and with any active paid exam plan. Upload a readable PDF so the app can prepare questions from its contents.", 462, 8.8, MUTED, leading=12.3)
    page_footer(c, 4, dark=True)


def page_five(c: cairo.Context, cache: Path) -> None:
    page_bg(c, GOLD)
    page_header(c)
    label(c, 42, 89, "AI TUTOR", NAVY, "#FFE4A8", size=7.2)
    draw_text(c, 42, 150, "Get help with", 29, NAVY, True)
    draw_text(c, 42, 184, "a difficult topic.", 29, GREEN, True)
    paragraph(c, 42, 206, "In AI Tutor, ask about the material you are studying. Request an explanation or a worked example.", 270, 10.3, NAVY, leading=15)

    draw_text(c, 43, 335, "PROMPTS TO TRY", 7.2, "#77530E", True)
    prompts = ["Explain this step in simpler terms.", "Work through an example about this topic."]
    for i, prompt in enumerate(prompts):
        py = 351 + i * 48
        rounded_rect(c, 42, py, 274, 37, 10, "#FFF8E8", "#E2B34E", .8)
        c.set_source_rgb(*color(GREEN)[:3])
        c.rectangle(54, py + 15.5, 6, 6)
        c.fill()
        draw_text(c, 71, py + 22, prompt, 8.7, NAVY, True)

    draw_image(c, ART / "iwanpass-slide-04-ai-tutor.png", 293, 320, 276, 351, cache)
    rounded_rect(c, 42, 680, 511, 104, 0, NAVY)
    label(c, 58, 691, "ACCESS NOTE", GOLD, "#28466E", size=6.7)
    draw_text(c, 58, 730, "AI Tutor requires an active paid exam plan.", 10.5, WHITE, True)
    paragraph(c, 58, 739, "It is not included in the 3-day trial. Any paid exam plan includes Tutor access.", 460, 8.9, "#DCE7F5", leading=12.5)
    page_footer(c, 5)


def page_six(c: cairo.Context, cache: Path) -> None:
    page_bg(c, PURPLE)
    page_header(c, dark=True)
    label(c, 42, 89, "RESULTS THAT POINT FORWARD", NAVY, GOLD, size=7.1)
    draw_text(c, 42, 150, "Check your score", 29, WHITE, True)
    draw_text(c, 42, 184, "and review answers.", 29, WHITE, True)
    paragraph(c, 42, 206, "When you finish a quiz, open the questions you missed and check the correct answers.", 292, 10.3, "#E9E3FC", leading=15)

    features = [
        ("Your score", "See the percentage you earned."),
        ("Answer review", "Compare your choice with the correct answer; read an explanation when available."),
        ("Topics to revisit", "The results may identify topics for more practice."),
        ("Dashboard", "Recent completed quizzes and scores appear on your dashboard."),
    ]
    y = 310
    for idx, (title, detail) in enumerate(features, 1):
        y += numbered_step(c, 42, y, idx, title, detail, 291, dark=True, accent="#DCD2FF")

    draw_image(c, ART / "iwanpass-slide-05-progress.png", 309, 323, 250, 345, cache)
    rounded_rect(c, 42, 695, 511, 76, 14, "#FFFFFF", fill_alpha=.96)
    draw_text(c, 58, 723, "Read the explanation before you start another set.", 9.2, PURPLE, True)
    draw_text(c, 58, 746, "Your dashboard lists recent completed quizzes and scores.", 8.4, MUTED)
    page_footer(c, 6, dark=True)


def page_seven(c: cairo.Context) -> None:
    page_bg(c, PAPER)
    page_header(c)
    label(c, 42, 88, "ACCESS AND PRICING", BLUE, PALE_BLUE, size=7)
    draw_text(c, 42, 150, "Trial and exam plans.", 27, NAVY, True)
    paragraph(c, 42, 164, "Use the trial for AI-generated and PDF quizzes, or choose a paid plan for exam access.", 500, 10, MUTED)

    rounded_rect(c, 42, 207, 511, 129, 15, NAVY)
    label(c, 58, 223, "3-DAY STARTER TRIAL", GOLD, "#28466E", size=7)
    draw_text(c, 58, 269, "Use AI-generated and PDF quizzes.", 12.6, WHITE, True)
    paragraph(c, 58, 279, "Trial access lasts three days from signup. AI Tutor and past questions require a paid plan.", 287, 8.8, "#DCE7F5", leading=12.5)
    rounded_rect(c, 392, 229, 141, 79, 12, "#24416A")
    draw_text(c, 407, 256, "72 HOURS", 10, GOLD, True)
    draw_text(c, 407, 278, "from signup", 8.5, WHITE, True)

    rounded_rect(c, 42, 354, 247, 211, 0, WHITE, "#E2EAF5", .8)
    fill(c, BLUE)
    c.rectangle(42, 354, 247, 4)
    c.fill()
    label(c, 58, 368, "INDIVIDUAL EXAM", BLUE, PALE_BLUE, size=6.7)
    draw_text(c, 58, 408, "One exam of your choice", 11.8, NAVY, True)
    rounded_rect(c, 58, 419, 215, 58, 0, PALE_BLUE)
    amount = "₦500"
    amount_width = text_width(c, amount, 26, True)
    month_width = text_width(c, "/ month", 9.5)
    amount_x = 58 + (215 - amount_width - 7 - month_width) / 2
    draw_text(c, amount_x, 458, amount, 26, BLUE, True)
    draw_text(c, amount_x + amount_width + 7, 458, "/ month", 9.5, MUTED)
    draw_text(c, 58, 499, "Annual", 8.8, MUTED, True)
    draw_text(c, 110, 499, "₦5,000 / year", 10.5, BLUE, True)
    paragraph(c, 58, 509, "Common Entrance · Junior WAEC · WAEC · NECO · JAMB", 211, 8.3, MUTED, leading=10.8)

    rounded_rect(c, 306, 354, 247, 211, 0, WHITE, "#E2EAF5", .8)
    fill(c, GREEN)
    c.rectangle(306, 354, 247, 4)
    c.fill()
    label(c, 322, 368, "WAEC + JAMB BUNDLE", GREEN, PALE_GREEN, size=6.7)
    label(c, 443, 368, "SAVE 30%", GREEN, PALE_GREEN, size=6.3, pad_x=7, pad_y=4)
    draw_text(c, 322, 408, "WAEC + JAMB access", 12, NAVY, True)
    rounded_rect(c, 322, 419, 215, 58, 0, PALE_GREEN)
    amount = "₦700"
    amount_width = text_width(c, amount, 26, True)
    month_width = text_width(c, "/ month", 9.5)
    amount_x = 322 + (215 - amount_width - 7 - month_width) / 2
    draw_text(c, amount_x, 458, amount, 26, GREEN, True)
    draw_text(c, amount_x + amount_width + 7, 458, "/ month", 9.5, MUTED)
    draw_text(c, 322, 499, "Annual", 8.8, MUTED, True)
    draw_text(c, 374, 499, "₦7,000 / year", 10.5, GREEN, True)
    paragraph(c, 322, 509, "Includes WAEC and JAMB past questions.", 211, 8.3, MUTED, leading=10.8)

    rounded_rect(c, 42, 584, 511, 147, 14, "#EDF3FA")
    draw_text(c, 58, 610, "Every paid plan also includes", 10.5, NAVY, True)
    paragraph(c, 58, 620, "AI-generated quizzes, PDF quizzes, AI Tutor, study recommendations and quiz analytics. Past questions are limited to the exam or exams on your plan.", 475, 8.8, MUTED, leading=12.4)
    fill(c, "#D5E1EF")
    c.rectangle(58, 682, 478, .8)
    c.fill()
    draw_text(c, 58, 706, "Payments renew manually. There is no automatic charge.", 8.5, BLUE, True)
    draw_text(c, 42, 759, "Prices shown in Nigerian naira (₦).", 7.6, MUTED)
    page_footer(c, 7)


def page_eight(c: cairo.Context, cache: Path) -> None:
    page_bg(c, NAVY)
    page_header(c, dark=True)
    label(c, 42, 89, "YOUR FIRST SESSION", NAVY, GOLD, size=7.2)
    draw_text(c, 42, 150, "Create your", 29, WHITE, True)
    draw_text(c, 42, 184, "study account.", 29, GOLD, True)
    paragraph(c, 42, 206, "Confirm your email, choose an exam and set your study preferences before starting a quiz.", 288, 10.3, "#DEE8F5", leading=15)

    y = 297
    steps = [
        ("Create an account", "Enter your name, email, password and student category."),
        ("Choose how to start", "Select the 3-day trial or go straight to paid access."),
        ("Confirm your email", "Open the confirmation link, then sign in."),
        ("Set your study preferences", "Pick an exam, subjects and a target score."),
        ("Start a quiz", "Choose past questions, a topic quiz or a PDF quiz."),
    ]
    for n, (title, detail) in enumerate(steps, 1):
        y += numbered_step(c, 42, y, n, title, detail, 300, dark=True)

    draw_image(c, ART / "iwanpass-slide-06-close.png", 330, 320, 225, 365, cache)
    rounded_rect(c, 42, 703, 511, 71, 14, "#24416A")
    draw_text(c, 59, 733, "Ready to practise? Create your account.", 11, WHITE, True)
    draw_text(c, 59, 752, "Visit iwanpass.com to start your first quiz.", 8.6, "#DCE7F5")
    page_footer(c, 8, dark=True)


def build_pdf() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    cache = Path(tempfile.mkdtemp(prefix="iwanpass-guide-art-"))
    surface = cairo.PDFSurface(str(OUTPUT), PAGE_W, PAGE_H)
    surface.set_metadata(cairo.PDF_METADATA_TITLE, "iWanPass Student Quick-Start Guide")
    surface.set_metadata(cairo.PDF_METADATA_AUTHOR, "iWanPass")
    surface.set_metadata(cairo.PDF_METADATA_SUBJECT, "A visual guide to iWanPass exam preparation tools, access, and study flows")
    context = cairo.Context(surface)
    pages = [
        lambda: page_one(context, cache),
        lambda: page_two(context, cache),
        lambda: page_three(context, cache),
        lambda: page_four(context, cache),
        lambda: page_five(context, cache),
        lambda: page_six(context, cache),
        lambda: page_seven(context),
        lambda: page_eight(context, cache),
    ]
    for draw_page in pages:
        draw_page()
        context.show_page()
    surface.finish()
    print(f"Created {OUTPUT}")
    print(f"File size: {OUTPUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    build_pdf()
