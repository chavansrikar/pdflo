import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { buildEpub, deterministicUuid, type EpubPage } from '@/lib/convert/pdf-to-epub';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Parses the first local file header: signature, compression method, name. */
function firstLocalEntry(bytes: Uint8Array): { method: number; name: string } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(view.getUint32(0, true)).toBe(0x04034b50); // PK\x03\x04
  const nameLength = view.getUint16(26, true);
  return {
    // 0 = STORE (no compression), 8 = DEFLATE.
    method: view.getUint16(8, true),
    name: new TextDecoder().decode(bytes.subarray(30, 30 + nameLength)),
  };
}

async function entryText(zip: JSZip, path: string): Promise<string> {
  const file = zip.file(path);
  expect(file, `expected ${path} in the EPUB`).not.toBeNull();
  return file!.async('string');
}

const samplePages: EpubPage[] = [
  { title: 'Opening', text: 'Fish & <Chips> "tasty" isn\'t it\nwrapped line\n\nSecond paragraph.' },
  { text: 'Page two text.' },
];

describe('buildEpub package structure', () => {
  it('stores the mimetype first and uncompressed', async () => {
    const bytes = await buildEpub(samplePages, { title: 'My Book', author: 'Ada' });

    expect(firstLocalEntry(bytes)).toEqual({ method: 0, name: 'mimetype' });

    const zip = await JSZip.loadAsync(bytes);
    // JSZip synthesizes directory entries on load; compare file entries only.
    const fileNames = Object.values(zip.files)
      .filter((file) => !file.dir)
      .map((file) => file.name);
    expect(fileNames).toEqual([
      'mimetype',
      'META-INF/container.xml',
      'OEBPS/content.opf',
      'OEBPS/nav.xhtml',
      'OEBPS/chapter-001.xhtml',
      'OEBPS/chapter-002.xhtml',
    ]);
    await expect(entryText(zip, 'mimetype')).resolves.toBe('application/epub+zip');
    const container = await entryText(zip, 'META-INF/container.xml');
    expect(container).toContain('full-path="OEBPS/content.opf"');
    expect(container).toContain('media-type="application/oebps-package+xml"');
  });

  it('references every chapter from the OPF manifest and spine', async () => {
    const bytes = await buildEpub(samplePages, { title: 'My Book', author: 'Ada & Bob' });
    const zip = await JSZip.loadAsync(bytes);
    const opf = await entryText(zip, 'OEBPS/content.opf');

    expect(opf).toContain('<dc:title>My Book</dc:title>');
    expect(opf).toContain('<dc:creator>Ada &amp; Bob</dc:creator>');
    expect(opf).toContain('<dc:language>en</dc:language>');
    expect(opf).toContain('<package xmlns="http://www.idpf.org/2007/opf"');
    expect(opf).toContain('unique-identifier="book-id" version="3.0"');
    expect(opf).toContain(
      '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    );
    expect(opf).toContain(
      '<item id="chapter-001" href="chapter-001.xhtml" media-type="application/xhtml+xml"/>',
    );
    expect(opf).toContain(
      '<item id="chapter-002" href="chapter-002.xhtml" media-type="application/xhtml+xml"/>',
    );
    expect(opf).toContain('<itemref idref="chapter-001"/>');
    expect(opf).toContain('<itemref idref="chapter-002"/>');

    const identifier = /<dc:identifier id="book-id">urn:uuid:([^<]+)<\/dc:identifier>/.exec(opf);
    expect(identifier?.[1]).toMatch(UUID_PATTERN);
    expect(identifier?.[1]).toBe(
      deterministicUuid('pdf-to-epub|My Book|Ada & Bob|2'),
    );
  });

  it('omits the creator when no author is known', async () => {
    const zip = await JSZip.loadAsync(await buildEpub(samplePages, { title: 'Anonymous' }));
    const opf = await entryText(zip, 'OEBPS/content.opf');
    expect(opf).not.toContain('<dc:creator>');
  });

  it('lists chapters in the nav document', async () => {
    const zip = await JSZip.loadAsync(await buildEpub(samplePages, { title: 'My Book' }));
    const nav = await entryText(zip, 'OEBPS/nav.xhtml');

    expect(nav).toContain('<nav epub:type="toc">');
    expect(nav).toContain('<a href="chapter-001.xhtml">Opening</a>');
    expect(nav).toContain('<a href="chapter-002.xhtml">Page 2</a>');
    expect(nav.indexOf('chapter-001.xhtml')).toBeLessThan(nav.indexOf('chapter-002.xhtml'));
  });
});

describe('buildEpub chapter content', () => {
  it('escapes XML in chapter text and rejoins wrapped lines into paragraphs', async () => {
    const zip = await JSZip.loadAsync(await buildEpub(samplePages, { title: 'My Book' }));
    const chapter = await entryText(zip, 'OEBPS/chapter-001.xhtml');

    expect(chapter).toContain('<h1>Opening</h1>');
    expect(chapter).toContain(
      '<p>Fish &amp; &lt;Chips&gt; &quot;tasty&quot; isn&apos;t it wrapped line</p>',
    );
    expect(chapter).toContain('<p>Second paragraph.</p>');
    expect(chapter).not.toContain('<Chips>');
  });

  it('defaults untitled pages to their page number', async () => {
    const zip = await JSZip.loadAsync(
      await buildEpub([{ text: 'Second page.', pageNumber: 7 }], { title: 'T' }),
    );
    const chapter = await entryText(zip, 'OEBPS/chapter-001.xhtml');
    expect(chapter).toContain('<h1>Page 7</h1>');
    expect(chapter).toContain('<p>Second page.</p>');
  });

  it('groups pages into one chapter per pagesPerChapter', async () => {
    const pages: EpubPage[] = [
      { text: 'Alpha page.' },
      { text: 'Beta page.' },
      { text: 'Gamma page.' },
    ];
    const zip = await JSZip.loadAsync(
      await buildEpub(pages, { title: 'Grouped', pagesPerChapter: 2 }),
    );

    expect(zip.file('OEBPS/chapter-003.xhtml')).toBeNull();
    const first = await entryText(zip, 'OEBPS/chapter-001.xhtml');
    expect(first).toContain('<h1>Pages 1-2</h1>');
    expect(first).toContain('<p>Alpha page.</p>');
    expect(first).toContain('<p>Beta page.</p>');

    const second = await entryText(zip, 'OEBPS/chapter-002.xhtml');
    expect(second).toContain('<h1>Page 3</h1>');
    expect(second).toContain('<p>Gamma page.</p>');

    const opf = await entryText(zip, 'OEBPS/content.opf');
    expect(opf.match(/<itemref /g)).toHaveLength(2);
  });
});

describe('buildEpub determinism and validation', () => {
  it('produces identical bytes for identical input', async () => {
    const first = await buildEpub(samplePages, { title: 'My Book', author: 'Ada' });
    const second = await buildEpub(samplePages, { title: 'My Book', author: 'Ada' });
    expect(second).toEqual(first);
  });

  it('derives stable, seed-sensitive UUIDs', () => {
    const uuid = deterministicUuid('pdf-to-epub|My Book||2');
    expect(uuid).toMatch(UUID_PATTERN);
    expect(deterministicUuid('pdf-to-epub|My Book||2')).toBe(uuid);
    expect(deterministicUuid('pdf-to-epub|My Book||3')).not.toBe(uuid);
  });

  it('rejects an empty page list', async () => {
    await expect(buildEpub([])).rejects.toThrowError(RangeError);
    await expect(buildEpub([], {})).rejects.toThrow('at least one page');
  });

  it('rejects a non-positive pagesPerChapter', async () => {
    await expect(buildEpub(samplePages, { pagesPerChapter: 0 })).rejects.toThrowError(RangeError);
    await expect(buildEpub(samplePages, { pagesPerChapter: 1.5 })).rejects.toThrowError(RangeError);
  });
});
