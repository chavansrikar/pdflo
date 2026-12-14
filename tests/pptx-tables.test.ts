import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { readPptx, type PptxShape } from '@/lib/convert/pptx-reader';
import { pptxToPdfDetailed } from '@/lib/convert/pptx-to-pdf';

/**
 * Hand-rolled minimal .pptx: one slide holding (in document order) a
 * theme-colored text shape, a 2x2 table whose first row is merged across
 * both columns, an unsupported chart graphicFrame, a picture, and a group
 * with text/picture/text children (for nested z-order). The theme
 * declares accent1 = FF00AA (not the built-in default 4472C4) and the slide
 * master maps bg1 -> lt1 (F8F9FA), so theme/clrMap resolution is observable.
 */

const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function pngBytes(): Uint8Array {
  const binary = atob(PNG_1X1_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

const PRESENTATION_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<p:sldMasterIdLst><p:sldMasterId r:id="rId2"/></p:sldMasterIdLst>
<p:sldSz cx="9144000" cy="5143500"/>
<p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst>
</p:presentation>`;

const PRESENTATION_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
</Relationships>`;

const SLIDE_MASTER_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
<p:cSld><p:spTree/></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
</p:sldMaster>`;

const SLIDE_MASTER_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

const THEME_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Test">
<a:themeElements>
<a:clrScheme name="Test">
<a:dk1><a:sysClr val="windowText" lastClr="102030"/></a:dk1>
<a:lt1><a:srgbClr val="F8F9FA"/></a:lt1>
<a:dk2><a:srgbClr val="334155"/></a:dk2>
<a:lt2><a:srgbClr val="E2E8F0"/></a:lt2>
<a:accent1><a:srgbClr val="FF00AA"/></a:accent1>
<a:accent2><a:srgbClr val="00CC66"/></a:accent2>
<a:accent3><a:srgbClr val="AAAAAA"/></a:accent3>
<a:accent4><a:srgbClr val="BBBBBB"/></a:accent4>
<a:accent5><a:srgbClr val="CCCCCC"/></a:accent5>
<a:accent6><a:srgbClr val="DDDDDD"/></a:accent6>
<a:hlink><a:srgbClr val="0563C1"/></a:hlink>
<a:folHlink><a:srgbClr val="954F72"/></a:folHlink>
</a:clrScheme>
<a:formatScheme name="Test"/>
<a:fontScheme name="Test"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>
</a:themeElements>
</a:theme>`;

const SLIDE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">
<p:cSld>
<p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill></p:bgPr></p:bg>
<p:spTree>
<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/></p:nvGrpSpPr><p:grpSpPr/>
<p:sp>
<p:nvSpPr><p:cNvPr id="2" name="AccentText"/><p:cNvSpPr/></p:nvSpPr>
<p:spPr><a:xfrm><a:off x="457200" y="457200"/><a:ext cx="3657600" cy="457200"/></a:xfrm></p:spPr>
<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:pPr algn="l"/><a:r><a:rPr lang="en-US" sz="1800"><a:solidFill><a:schemeClr val="accent1"><a:lumMod val="50000"/></a:schemeClr></a:solidFill></a:rPr><a:t>ThemeAccent</a:t></a:r></a:p></p:txBody>
</p:sp>
<p:graphicFrame>
<p:nvGraphicFramePr><p:cNvPr id="3" name="Table 1"/><p:cNvGraphicFramePr/></p:nvGraphicFramePr>
<p:xfrm><a:off x="457200" y="1371600"/><a:ext cx="3657600" cy="1828800"/></p:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
<a:tbl>
<a:tblPr firstRow="1" bandRow="1"><a:tableStyleId>{test-style-id}</a:tableStyleId></a:tblPr>
<a:tblGrid><a:gridCol w="1828800"/><a:gridCol w="1828800"/></a:tblGrid>
<a:tr h="914400">
<a:tc gridSpan="2"><a:txBody><a:bodyPr/><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="1400"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:rPr><a:t>MergedTitle</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></a:tcPr></a:tc>
<a:tc hMerge="1"><a:txBody><a:bodyPr/><a:p/></a:txBody><a:tcPr/></a:tc>
</a:tr>
<a:tr h="914400">
<a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="1400"/><a:t>AlphaCell</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:tcPr></a:tc>
<a:tc><a:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="1400"/><a:t>BetaCell</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:schemeClr val="accent2"><a:tint val="50000"/></a:schemeClr></a:solidFill></a:tcPr></a:tc>
</a:tr>
</a:tbl>
</a:graphicData></a:graphic>
</p:graphicFrame>
<p:graphicFrame>
<p:nvGraphicFramePr><p:cNvPr id="4" name="Chart 1"/><p:cNvGraphicFramePr/></p:nvGraphicFramePr>
<p:xfrm><a:off x="457200" y="3657600"/><a:ext cx="1828800" cy="914400"/></p:xfrm>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart r:id="rId9"/></a:graphicData></a:graphic>
</p:graphicFrame>
<p:pic>
<p:nvPicPr><p:cNvPr id="5" name="Picture 1"/><p:cNvPicPr/></p:nvPicPr>
<p:blipFill><a:blip r:embed="rId1"/></p:blipFill>
<p:spPr><a:xfrm><a:off x="4572000" y="457200"/><a:ext cx="914400" cy="914400"/></a:xfrm></p:spPr>
</p:pic>
<p:grpSp>
<p:nvGrpSpPr><p:cNvPr id="6" name="Group 1"/><p:cNvGrpSpPr/></p:nvGrpSpPr>
<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="5143500"/><a:chOff x="0" y="0"/><a:chExt cx="9144000" cy="5143500"/></a:xfrm></p:grpSpPr>
<p:sp><p:nvSpPr><p:cNvPr id="7" name="GroupA"/><p:cNvSpPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="4572000"/><a:ext cx="1828800" cy="457200"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="1200"/><a:t>GroupFirst</a:t></a:r></a:p></p:txBody></p:sp>
<p:pic><p:nvPicPr><p:cNvPr id="8" name="GroupPic"/><p:cNvPicPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId1"/></p:blipFill><p:spPr><a:xfrm><a:off x="5486400" y="4572000"/><a:ext cx="914400" cy="914400"/></a:xfrm></p:spPr></p:pic>
<p:sp><p:nvSpPr><p:cNvPr id="9" name="GroupB"/><p:cNvSpPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="7315200" y="4572000"/><a:ext cx="1828800" cy="457200"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="1200"/><a:t>GroupSecond</a:t></a:r></a:p></p:txBody></p:sp>
</p:grpSp>
</p:spTree>
</p:cSld>
</p:sld>`;

const SLIDE_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
</Relationships>`;

async function buildDeck(): Promise<File> {
  const zip = new JSZip();
  zip.file('ppt/presentation.xml', PRESENTATION_XML);
  zip.file('ppt/_rels/presentation.xml.rels', PRESENTATION_RELS);
  zip.file('ppt/slideMasters/slideMaster1.xml', SLIDE_MASTER_XML);
  zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', SLIDE_MASTER_RELS);
  zip.file('ppt/theme/theme1.xml', THEME_XML);
  zip.file('ppt/slides/slide1.xml', SLIDE_XML);
  zip.file('ppt/slides/_rels/slide1.xml.rels', SLIDE_RELS);
  zip.file('ppt/media/image1.png', pngBytes());
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return new File([new Uint8Array(bytes)], 'deck-table.pptx', {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

function tableOf(shapes: PptxShape[]): Extract<PptxShape, { kind: 'table' }> {
  const table = shapes.find((shape) => shape.kind === 'table');
  if (!table || table.kind !== 'table') throw new Error('expected a table shape');
  return table;
}

async function openPdf(bytes: Uint8Array) {
  const pdfjs = await import('pdfjs-dist');
  // No workerSrc under Node: pdf.js falls back to a fake worker, enough for text/operators.
  return { pdfjs, doc: await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise };
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const { doc } = await openPdf(bytes);
  let text = '';
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    text += content.items.map((item) => ('str' in item ? item.str : '')).join(' ') + '\n';
  }
  return text;
}

async function extractPdfFillColors(bytes: Uint8Array): Promise<Array<[number, number, number]>> {
  const { pdfjs, doc } = await openPdf(bytes);
  const page = await doc.getPage(1);
  const operators = await page.getOperatorList();
  const fillOp = (pdfjs.OPS as Record<string, number>)['setFillRGBColor'];
  const colors: Array<[number, number, number]> = [];
  operators.fnArray.forEach((fn, index) => {
    if (fn !== fillOp) return;
    const args = operators.argsArray[index] as unknown[];
    // pdf.js may hand back either [r, g, b] numbers or a single '#rrggbb' string.
    if (typeof args[0] === 'string' && /^#[0-9a-f]{6}$/i.test(args[0])) {
      const int = Number.parseInt(args[0].slice(1), 16);
      colors.push([((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255]);
    } else if (args.length >= 3 && args.every((arg) => typeof arg === 'number')) {
      colors.push([args[0] as number, args[1] as number, args[2] as number]);
    }
  });
  return colors;
}

describe('PPTX tables, theme colors and z-order', () => {
  it('reads the table, resolves theme/clrMap colors, preserves document order and warns about the chart', async () => {
    const deck = await readPptx(await buildDeck());
    expect(deck.slides).toHaveLength(1);
    const slide = deck.slides[0]!;

    // bg1 (slide master clrMap) -> lt1 (theme) F8F9FA, not the white default.
    expect(slide.background).toBe('#F8F9FA');

    // Document order was text, table, chart (dropped), picture, then a group
    // holding text/picture/text. The old pictures-first pass would have put
    // the images first inside each container.
    expect(slide.shapes.map((shape) => shape.kind)).toEqual([
      'text',
      'table',
      'image',
      'text',
      'image',
      'text',
    ]);
    const groupTexts = slide.shapes.slice(3).map((shape) =>
      shape.kind === 'text' ? shape.runs.map((run) => run.text).join('') : shape.kind,
    );
    expect(groupTexts).toEqual(['GroupFirst', 'image', 'GroupSecond']);

    const textShape = slide.shapes[0]!;
    if (textShape.kind !== 'text') throw new Error('expected text shape first');
    // accent1 FF00AA under lumMod 50% -> 80 00 55.
    expect(textShape.runs.map((run) => run.text)).toEqual(['ThemeAccent']);
    expect(textShape.runs[0]!.color).toBe('#800055');

    const table = tableOf(slide.shapes);
    expect(table.colWidths).toEqual([1_828_800, 1_828_800]);
    expect(table.rows).toHaveLength(2);
    expect(table.rows.map((row) => row.height)).toEqual([914_400, 914_400]);

    const [merged, covered] = table.rows[0]!.cells;
    expect(merged!.gridSpan).toBe(2);
    expect(merged!.fill).toBe('#FF00AA'); // theme accent1, not the built-in #4472C4
    expect(merged!.runs.map((run) => run.text).join('')).toBe('MergedTitle');
    // tx1 -> clrMap -> dk1 -> sysClr lastClr 102030.
    expect(merged!.runs[0]!.color).toBe('#102030');
    expect(covered!.hMerge).toBe(true);

    const [alpha, beta] = table.rows[1]!.cells;
    expect(alpha!.runs.map((run) => run.text).join('')).toBe('AlphaCell');
    expect(alpha!.fill).toBe('#112233');
    expect(beta!.runs.map((run) => run.text).join('')).toBe('BetaCell');
    // accent2 00CC66 tinted 50% toward white -> 80E6B3 (approximate sRGB blend).
    expect(beta!.fill).toBe('#80E6B3');

    expect(deck.warnings.join('\n')).toContain('1 unsupported');
    expect(deck.warnings.join('\n')).toContain('SmartArt');
  });

  it('renders the table text and theme fill color into the PDF', async () => {
    const { bytes, warnings } = await pptxToPdfDetailed(await buildDeck());
    expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(warnings.join('\n')).toContain('1 unsupported');

    const text = await extractPdfText(bytes);
    expect(text).toContain('ThemeAccent');
    expect(text).toContain('MergedTitle');
    expect(text).toContain('AlphaCell');
    expect(text).toContain('BetaCell');

    const fills = await extractPdfFillColors(bytes);
    const closeTo = (color: [number, number, number], r: number, g: number, b: number) =>
      Math.abs(color[0] - r) < 0.02 && Math.abs(color[1] - g) < 0.02 && Math.abs(color[2] - b) < 0.02;
    // Merged-cell fill: theme accent1 FF00AA. The hardcoded default accent1
    // (4472C4 ~= 0.27,0.45,0.77) must not appear instead.
    expect(fills.some((color) => closeTo(color, 1, 0, 170 / 255))).toBe(true);
    expect(fills.some((color) => closeTo(color, 0x44 / 255, 0x72 / 255, 0xc4 / 255))).toBe(false);
    // lumMod-halved accent1 text color ~= (0.5, 0, 0.33).
    expect(fills.some((color) => closeTo(color, 0.5, 0, 85 / 255))).toBe(true);
  });
});
