"""Create the TripPilot assignment DOCX and printable HTML from COURSEWORK.md."""

import argparse
import html
from pathlib import Path
import re
import struct
from zipfile import ZIP_DEFLATED, ZipFile
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
OFFICE = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
PACKAGE = "http://schemas.openxmlformats.org/package/2006/relationships"
XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
INLINE = re.compile(r"\[([^\]]+)\]\((https?://[^)]+)\)|\*([^*]+)\*|`([^`]+)`")
FIGURE = re.compile(r"!\[([^\]]+)\]\((figures/[a-z-]+\.png)\)")


def read_report():
    source = (DOCS / "COURSEWORK.md").read_text(encoding="utf-8")
    if "{{" in source:
        raise ValueError("Complete the verification section before exporting.")
    source_for_count = re.sub(r"\]\([^)]*\)", "]", source)
    word_count = len(re.findall(r"\b[\w]+(?:[’'-][\w]+)*\b", source_for_count))
    if word_count > 2750:
        raise ValueError(f"The report has {word_count} words. The limit is 2750.")
    lines = source.splitlines()
    start = next(index for index, line in enumerate(lines) if line.startswith("## "))
    cover = [line.strip() for line in lines[1:start] if line.strip()]
    sections = []
    figures = 0
    for block in re.split(r"\n\s*\n", "\n".join(lines[start:])):
        group = block.strip().splitlines()
        if not group:
            continue
        first = group[0]
        image = FIGURE.fullmatch(first)
        if first.startswith("## "):
            sections.append((first[3:], []))
        elif image:
            figures += 1
            label, filename = image.groups()
            sections[-1][1].append(("figure", (figures, label, DOCS / filename)))
        elif first.startswith("|"):
            rows = [[cell.strip() for cell in line.strip("|").split("|")] for line in group]
            sections[-1][1].append(("table", rows[:1] + rows[2:]))
        elif first.startswith("- "):
            sections[-1][1].extend(("reference", line[2:]) for line in group)
        else:
            kind = "caption" if first.startswith("Table ") else "paragraph"
            sections[-1][1].append((kind, " ".join(group)))
    if figures != 13:
        raise ValueError(f"Expected 13 numbered figures, found {figures}.")
    return lines[0][2:], cover, sections, word_count


def inline(text, segment):
    output = []
    offset = 0
    for mark in INLINE.finditer(text):
        output.append(segment(text[offset:mark.start()]))
        if mark[1]:
            output.append(segment(mark[1], url=mark[2]))
        elif mark[3]:
            output.append(segment(mark[3], italic=True))
        else:
            output.append(segment(mark[4]))
        offset = mark.end()
    output.append(segment(text[offset:]))
    return "".join(output)


def html_text(text, italic=False, url=None):
    value = html.escape(text)
    if url:
        return f'<a href="{html.escape(url)}">{value}</a>'
    return f"<em>{value}</em>" if italic else value


def write_html(filename, title, cover, sections):
    document = [f"""<!doctype html><html lang="en"><meta charset="utf-8">
<title>{html.escape(title)} — Coursework Report</title>
<style>
  @page {{ size: A4; margin: 20mm 21mm 21mm; }}
  body {{ margin: 0; color: #17231f; font: 12pt/1.26 'Times New Roman', serif; }}
  .cover {{ text-align: center; padding-top: 37mm; break-after: page; }}
  .cover h1 {{ font-size: 26pt; margin: 34mm 0 18mm; }}
  .cover .meta {{ margin: 0 0 5pt; }}
  .cover .place {{ margin-top: 22mm; }}
  .contents {{ break-after: page; }}
  .contents p {{ border-bottom: 1px solid #dfe7df; margin: 0; padding: 5pt 2pt; }}
  .contents a {{ text-decoration: none; }}
  h2 {{ color: #183c31; font-size: 16pt; line-height: 1.16; margin: 14pt 0 7pt; break-after: avoid; }}
  p {{ margin: 0 0 8pt; widows: 2; orphans: 2; }}
  a {{ color: #175444; text-underline-offset: 2px; }}
  figure {{ display: flex; flex-direction: column; align-items: center; margin: 7pt 0 11pt; break-inside: avoid; }}
  figure img {{ display: block; max-width: 100%; max-height: 310pt; object-fit: contain; }}
  figcaption, .caption {{ font-size: 11pt; font-style: italic; margin: 4pt 0 0; }}
  .figure-row {{ break-before: page; }}
  .reference {{ padding-left: 12pt; text-indent: -12pt; }}
  .caption {{ break-after: avoid; }}
  table {{ width: 100%; border-collapse: collapse; margin: 5pt 0 11pt; break-inside: avoid; font-size: 11pt; }}
  th, td {{ text-align: left; vertical-align: top; border: 1px solid #b9ccc2; padding: 5pt; }}
  th {{ background: #e7f0e9; }}
  .appendix {{ break-before: page; }}
</style><main><section class="cover">"""]
    document.extend(f"<p>{html.escape(line)}</p>" for line in cover[:3])
    document.append(f"<h1>{html.escape(title)}</h1>")
    for line in cover[3:]:
        style = "place" if line == cover[-1] else "meta"
        document.append(f'<p class="{style}">{html.escape(line)}</p>')
    document.append('</section><nav class="contents"><h2>Table of contents</h2>')
    for index, (heading, _) in enumerate(sections, 1):
        document.append(f'<p><a href="#section-{index}">{html.escape(heading)}</a></p>')
    document.append("</nav>")
    for index, (heading, blocks) in enumerate(sections, 1):
        style = ' class="appendix"' if heading.startswith("Appendix") else ""
        document.append(f'<h2 id="section-{index}"{style}>{html.escape(heading)}</h2>')
        for kind, data in blocks:
            if kind == "figure":
                number, label, path = data
                row = ' class="figure-row"' if number in {5, 7, 9, 11, 13} else ""
                document.append(f'<figure{row}><img src="{path.as_uri()}" alt="{html.escape(label)}"><figcaption>{html.escape(label)}</figcaption></figure>')
            elif kind == "table":
                document.append("<table>")
                for row_index, row in enumerate(data):
                    tag = "td" if row_index else "th"
                    document.append("<tr>" + "".join(f"<{tag}>{inline(cell, html_text)}</{tag}>" for cell in row) + "</tr>")
                document.append("</table>")
            else:
                document.append(f'<p class="{kind}">{inline(data, html_text)}</p>')
    document.append("</main></html>")
    filename.write_text("\n".join(document), encoding="utf-8")


def word_run(text, italic=False, linked=False):
    formatting = '<w:color w:val="175444"/><w:u w:val="single"/>' if linked else ""
    if italic:
        formatting += "<w:i/>"
    return f'<w:r><w:rPr>{formatting}</w:rPr><w:t xml:space="preserve">{html.escape(text)}</w:t></w:r>'


def paragraph(style, text, spacing=""):
    return f'<w:p><w:pPr><w:pStyle w:val="{style}"/>{spacing}</w:pPr>{text}</w:p>'


def word_style(name, point, *, color="17231F", align="left", before=0, after=140, bold=False, italic=False, keep=False, heading=False):
    keep_next = "<w:keepNext/>" if keep else ""
    level = '<w:outlineLvl w:val="0"/>' if heading else ""
    return f'''<w:style w:type="paragraph" w:styleId="{name}"><w:name w:val="{name}"/>
    <w:pPr>{keep_next}<w:widowControl/><w:spacing w:before="{before}" w:after="{after}" w:line="290" w:lineRule="auto"/>
    <w:jc w:val="{align}"/>{level}</w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>
    {'<w:b/>' if bold else ''}{'<w:i/>' if italic else ''}<w:color w:val="{color}"/><w:sz w:val="{point * 2}"/><w:szCs w:val="{point * 2}"/></w:rPr></w:style>'''


def drawing(image_id, name, content, max_height):
    if content[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Invalid figure {name}")
    width, height = struct.unpack(">II", content[16:24])
    scale = min(467 / width, max_height / height) * 12700
    x, y = round(width * scale), round(height * scale)
    return f'''<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{x}" cy="{y}"/>
    <wp:docPr id="{image_id}" name="Figure {image_id}" descr="{html.escape(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>
    <pic:nvPicPr><pic:cNvPr id="{image_id}" name="Figure {image_id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="image{image_id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
    <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{x}" cy="{y}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
    </pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'''


def write_docx(filename, title, cover, sections):
    links = {}
    images = {}

    def segment(text, italic=False, url=None):
        run = word_run(text, italic, linked=bool(url))
        if not url:
            return run
        key = links.setdefault(url, f"link{len(links) + 1}")
        return f'<w:hyperlink r:id="{key}">{run}</w:hyperlink>'

    body = [paragraph("Cover", word_run(line), '<w:spacing w:before="1960" w:after="140"/>' if index == 0 else "") for index, line in enumerate(cover[:3])]
    body.append(paragraph("Title", word_run(title), '<w:spacing w:before="1680" w:after="960"/>'))
    for line in cover[3:]:
        body.append(paragraph("Cover", word_run(line), '<w:spacing w:before="1000"/>' if line == cover[-1] else ""))
    body.append(paragraph("Heading1", word_run("Table of contents"), "<w:pageBreakBefore/>"))
    for index, (heading, _) in enumerate(sections, 1):
        body.append(paragraph("Contents", f'<w:hyperlink w:anchor="section{index}">{word_run(heading, linked=True)}</w:hyperlink>'))
    for index, (heading, blocks) in enumerate(sections, 1):
        anchor = f'<w:bookmarkStart w:id="{index}" w:name="section{index}"/>{word_run(heading)}<w:bookmarkEnd w:id="{index}"/>'
        body.append(paragraph("Heading1", anchor, "<w:pageBreakBefore/>" if index == 1 or heading.startswith("Appendix") else ""))
        for kind, data in blocks:
            if kind == "figure":
                number, label, path = data
                content = images[number] = path.read_bytes()
                page_break = "<w:pageBreakBefore/>" if number in {5, 7, 9, 11, 13} else ""
                body.append(paragraph("Figure", drawing(number, label, content, 305), page_break))
                body.append(paragraph("Caption", word_run(label)))
            elif kind == "table":
                grid = '<w:tblGrid>' + '<w:gridCol w:w="3174"/>' * len(data[0]) + '</w:tblGrid>'
                body.append('<w:tbl><w:tblPr><w:tblW w:w="9522" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4" w:color="B9CCC2"/></w:tblBorders></w:tblPr>' + grid)
                for row_index, row in enumerate(data):
                    body.append("<w:tr><w:trPr><w:cantSplit/></w:trPr>")
                    for cell in row:
                        fill = '<w:shd w:fill="E7F0E9"/>' if row_index == 0 else ""
                        body.append(f'<w:tc><w:tcPr>{fill}</w:tcPr>{paragraph("Cell", inline(cell, segment))}</w:tc>')
                    body.append("</w:tr>")
                body.append("</w:tbl>")
            else:
                style = {"caption": "TableCaption", "reference": "Reference"}.get(kind, "Normal")
                body.append(paragraph(style, inline(data, segment)))

    body.append('''<w:sectPr><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/>
    <w:pgMar w:top="1134" w:right="1191" w:bottom="1191" w:left="1191" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>''')
    doc = f'''{XML}<w:document xmlns:w="{OFFICE}" xmlns:r="{REL}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>{''.join(body)}</w:body></w:document>'''
    styles = [
        word_style("Normal", 12), word_style("Cover", 12, align="center"), word_style("Title", 26, align="center", bold=True, color="183C31"),
        word_style("Heading1", 16, color="183C31", before=240, after=125, bold=True, keep=True, heading=True),
        word_style("Contents", 12, after=160), word_style("Caption", 11, align="center", italic=True),
        word_style("TableCaption", 11, before=80, after=125, italic=True, keep=True), word_style("Cell", 11, before=80, after=80),
        word_style("Figure", 12, align="center", before=85, after=55, keep=True), word_style("Reference", 12, after=120),
        word_style("Footer", 10, align="center", after=0),
    ]
    relationships = [f'<Relationship Id="{key}" Type="{REL}/{kind}" Target="{target}"/>' for key, kind, target in [("styles", "styles", "styles.xml"), ("footer", "footer", "footer.xml")]]
    relationships.extend(f'<Relationship Id="image{i}" Type="{REL}/image" Target="media/figure{i}.png"/>' for i in images)
    relationships.extend(f'<Relationship Id="{key}" Type="{REL}/hyperlink" Target="{html.escape(url)}" TargetMode="External"/>' for url, key in links.items())
    content_types = '''<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'''
    types = "".join(f'<Override PartName="/word/{part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.{kind}+xml"/>' for part, kind in [("document", "document.main"), ("styles", "styles"), ("footer", "footer")])
    foot = "<w:fldSimple w:instr=\"PAGE\">" + word_run("1") + "</w:fldSimple>"
    parts = {
        "[Content_Types].xml": f'{XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">{content_types}{types}</Types>',
        "_rels/.rels": f'{XML}<Relationships xmlns="{PACKAGE}"><Relationship Id="root" Type="{REL}/officeDocument" Target="word/document.xml"/></Relationships>',
        "word/document.xml": doc,
        "word/_rels/document.xml.rels": f'{XML}<Relationships xmlns="{PACKAGE}">{"".join(relationships)}</Relationships>',
        "word/styles.xml": f'{XML}<w:styles xmlns:w="{OFFICE}">{"".join(styles)}</w:styles>',
        "word/footer.xml": f'{XML}<w:ftr xmlns:w="{OFFICE}">{paragraph("Footer", foot)}</w:ftr>',
    }
    with ZipFile(filename, "w", compression=ZIP_DEFLATED) as package:
        for name, value in parts.items():
            ElementTree.fromstring(value)
            package.writestr(name, value)
        for index, value in images.items():
            package.writestr(f"word/media/figure{index}.png", value)
    with ZipFile(filename) as package:
        if package.testzip() is not None:
            raise ValueError("The DOCX package is damaged.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("html", type=Path, help="Path for the intermediate print HTML")
    args = cli.parse_args()
    title, cover, sections, words = read_report()
    write_docx(DOCS / "TripPilot_Report.docx", title, cover, sections)
    write_html(args.html, title, cover, sections)
    print(f"Created DOCX and report HTML with {words} words and 13 figures.")


if __name__ == "__main__":
    main()
