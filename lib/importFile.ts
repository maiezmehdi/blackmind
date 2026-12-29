// Reads a document the author wants the course to be built from.
export const ACCEPT = '.txt,.md,.markdown,.csv,.docx';
const LIMIT = 40000;

export const readSourceFile = async (file: File): Promise<{ name: string; text: string; cut: boolean }> => {
  let text = '';
  if (/\.docx$/i.test(file.name)) {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const xml = await zip.file('word/document.xml')?.async('string');
    if (!xml) throw new Error('unreadable');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    text = [...doc.getElementsByTagName('w:p')]
      .map((p) => [...p.getElementsByTagName('w:t')].map((n) => n.textContent || '').join(''))
      .join('\n');
  } else if (/\.(txt|md|markdown|csv)$/i.test(file.name)) {
    text = await file.text();
  } else {
    throw new Error('unsupported');
  }
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error('empty');
  return { name: file.name, text: text.slice(0, LIMIT), cut: text.length > LIMIT };
};
