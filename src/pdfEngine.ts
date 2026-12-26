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

export async function renderPdfPageToCanvas(
  pdfBytes: ArrayBuffer,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number
): Promise<void> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) }).promise;
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  await page.render({ canvasContext: ctx, viewport }).promise;
}
