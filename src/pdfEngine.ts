/// <reference types="vite/client" />
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { callAIVisionOCR } from './aiProviders';
import { AISettings, PageRecord } from './storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface ProcessProgress {
  current: number;
  total: number;
  status: string;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function processPdfBytes(
  pdfBytes: ArrayBuffer,
  docId: string,
  aiSettings: AISettings,
  scanImagesWithAI: boolean,
  startPage: number,
  endPage: number,
  onProgress: (p: ProcessProgress) => void
): Promise<{ pages: PageRecord[]; pdfBytes: ArrayBuffer; totalPages: number }> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) }).promise;
  const totalPages = pdf.numPages;

  const from = Math.max(1, startPage);
  const to = Math.min(totalPages, endPage > 0 ? endPage : totalPages);
  const pages: PageRecord[] = [];

  for (let i = from; i <= to; i++) {
    onProgress({
      current: i - from + 1,
      total: to - from + 1,
      status: `Reading PDF page ${i} of ${to}...`
    });

    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const extracted = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    let finalText = extracted;
    let sourceType: PageRecord['sourceType'] = 'pdf-text';

    if (extracted.length < 15 && scanImagesWithAI) {
      onProgress({
        current: i - from + 1,
        total: to - from + 1,
        status: `Scanning image page ${i} of ${to} with AI Vision...`
      });
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
        const imgUrl = canvas.toDataURL('image/jpeg', 0.82);
        finalText = await callAIVisionOCR(aiSettings, imgUrl);
        sourceType = 'ai-vision';
      }
    }

    pages.push({
      id: `${docId}_p${i}`,
      docId,
      pageNumber: i,
      text: finalText,
      sourceType
    });
  }

  return { pages, pdfBytes, totalPages };
}

export async function processPhotoDataUrls(
  dataUrls: string[],
  docId: string,
  aiSettings: AISettings,
  onProgress: (p: ProcessProgress) => void
): Promise<PageRecord[]> {
  const pages: PageRecord[] = [];
  for (let i = 0; i < dataUrls.length; i++) {
    const pageNum = i + 1;
    onProgress({
      current: pageNum,
      total: dataUrls.length,
      status: `Scanning photo ${pageNum} of ${dataUrls.length} with AI Vision...`
    });
    const imageDataUrl = dataUrls[i];
    const text = await callAIVisionOCR(aiSettings, imageDataUrl);

    pages.push({
      id: `${docId}_p${pageNum}`,
      docId,
      pageNumber: pageNum,
      text,
      sourceType: 'ai-vision',
      imageDataUrl
    });
  }
  return pages;
}

interface PositionedTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

function buildNormalizedWithMap(raw: string): { norm: string; map: number[] } {
  let norm = '';
  const map: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i].normalize('NFKC').toLowerCase();
    if (/[\p{L}\p{N}]/u.test(ch)) {
      for (let j = 0; j < ch.length; j++) {
        norm += ch[j];
        map.push(i);
      }
    }
  }
  return { norm, map };
}

export async function renderPdfPageToCanvas(
  pdfBytes: ArrayBuffer,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  highlightQuote = ''
): Promise<void> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) }).promise;
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  await page.render({ canvasContext: ctx, viewport }).promise;

  const cleanQuote = highlightQuote.trim();
  if (!cleanQuote) return;

  const textContent = await page.getTextContent();
  let fullText = '';
  const spans: Array<{ start: number; end: number; item: PositionedTextItem }> = [];

  for (const rawItem of textContent.items) {
    if (
      'str' in rawItem &&
      'transform' in rawItem &&
      'width' in rawItem &&
      'height' in rawItem &&
      rawItem.str
    ) {
      const start = fullText.length;
      fullText += rawItem.str + ' ';
      spans.push({
        start,
        end: fullText.length - 1,
        item: rawItem as PositionedTextItem
      });
    }
  }

  if (spans.length === 0) return;

  const { norm: normPage, map } = buildNormalizedWithMap(fullText);
  const { norm: normQuote } = buildNormalizedWithMap(cleanQuote);
  if (!normQuote) return;

  const matchedRanges: Array<{ origStart: number; origEnd: number }> = [];

  const fullIdx = normPage.indexOf(normQuote);
  if (fullIdx !== -1) {
    matchedRanges.push({
      origStart: map[fullIdx],
      origEnd: map[fullIdx + normQuote.length - 1]
    });
  } else {
    const segments = cleanQuote
      .split(/[.!?;,\n…]+|\.\.\./)
      .map((s) => buildNormalizedWithMap(s).norm)
      .filter((s) => s.length >= 6);

    for (const seg of segments) {
      const idx = normPage.indexOf(seg);
      if (idx !== -1) {
        matchedRanges.push({
          origStart: map[idx],
          origEnd: map[idx + seg.length - 1]
        });
      }
    }
  }

  if (matchedRanges.length === 0) return;

  ctx.save();
  for (const sp of spans) {
    const isHit = matchedRanges.some(
      (r) => sp.end >= r.origStart && sp.start <= r.origEnd
    );
    if (!isHit) continue;

    const tx = pdfjsLib.Util.transform(viewport.transform, sp.item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]) || sp.item.height * scale || 12;
    const x = tx[4] - 2;
    const y = tx[5] - fontHeight * 0.88;
    const w = Math.max(4, sp.item.width * scale + 4);
    const h = fontHeight * 1.22;

    ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.fillRect(x, y + h - 2, w, 2);
  }
  ctx.restore();
}
