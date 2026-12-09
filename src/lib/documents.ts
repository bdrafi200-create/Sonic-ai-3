import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_CHARS = 200_000;

export interface ExtractedDocument {
  name: string;
  mimeType: string;
  text: string;
  pages?: number;
  truncated: boolean;
  note?: string;
}

export function isSupportedDocument(file: File): boolean {
  const name = file.name.toLowerCase();
  return /\.(pdf|docx|txt|csv|json|md|log)$/.test(name) || ['application/pdf', 'text/plain', 'text/csv', 'application/json'].includes(file.type);
}

async function extractPdf(file: File): Promise<{ text: string; pages: number }> {
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const chunks: string[] = [];
  const pages = Math.min(doc.numPages, 80);
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) chunks.push(`[page ${i}] ${pageText}`);
    if (chunks.join('\n').length > MAX_CHARS) break;
  }
  return { text: chunks.join('\n\n'), pages: doc.numPages };
}

async function extractDocx(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  const name = file.name;
  const lower = name.toLowerCase();
  const base: Omit<ExtractedDocument, 'text'> = { name, mimeType: file.type || 'application/octet-stream', truncated: false };

  let text = '';
  let pages: number | undefined;

  try {
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      const result = await extractPdf(file);
      text = result.text;
      pages = result.pages;
      if (!text.trim()) {
        return { ...base, pages, text: '', truncated: false, note: 'This PDF has no extractable text — it is probably a scan. Use OCR with an image or a scanned-page tool.' };
      }
    } else if (lower.endsWith('.docx')) {
      text = await extractDocx(file);
    } else if (lower.endsWith('.doc')) {
      throw new Error('Legacy .doc files are not supported. Save as .docx and try again.');
    } else if (/\.(txt|csv|json|md|log)$/.test(lower) || file.type.startsWith('text/') || file.type === 'application/json') {
      text = await file.text();
    } else {
      throw new Error(`Unsupported document type: ${file.type || lower}. Supported: PDF, DOCX, TXT, CSV, JSON, MD.`);
    }
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'The document could not be read.');
  }

  const truncated = text.length > MAX_CHARS;
  return { ...base, pages, text: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}

export function dataUrlToBase64(dataUrl: string): string {
  return dataUrl.split(',')[1] ?? '';
}
