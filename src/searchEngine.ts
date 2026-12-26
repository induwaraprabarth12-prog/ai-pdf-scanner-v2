import { callAIStrictSearch, callGeminiDirectPdfSearch } from './aiProviders';
import { AISettings, PageRecord, StrictAIResult, VerifiedMatch } from './storage';

function normalizeText(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeUniversal(input: string): string[] {
  const norm = normalizeText(input);
  if (!norm) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
    const tokens: string[] = [];
    for (const seg of segmenter.segment(norm)) {
      const w = seg.segment.trim();
      if (seg.isWordLike && w.length >= 1) tokens.push(w);
    }
    if (tokens.length > 0) return tokens;
  }

  return norm.split(' ').filter((w) => w.length >= 2);
}

function rankPagesForAI(pages: PageRecord[], query: string): PageRecord[] {
  const terms = tokenizeUniversal(query);
  const normQuery = normalizeText(query);

  const scored = pages.map((page) => {
    const normPage = normalizeText(page.text);
    let score = 0;
    if (normQuery.length > 1 && normPage.includes(normQuery)) score += 20;
    for (const t of terms) {
      if (t.length >= 2 && normPage.includes(t)) score += 3;
    }
    return { page, score };
  });

  scored.sort((a, b) => b.score - a.score || a.page.pageNumber - b.page.pageNumber);
  return scored.map((s) => s.page);
}

function verifyQuoteOnPage(page: PageRecord, quote: string): VerifiedMatch | null {
  const compactPage = page.text.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const compactQuote = quote.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!compactQuote) return null;

  if (compactPage.toLowerCase().includes(compactQuote.toLowerCase())) {
    return {
      page: page.pageNumber,
      exactQuote: compactQuote,
      verifiedLevel: 'exact'
    };
  }

  const normPage = normalizeText(page.text);
  const normQuote = normalizeText(compactQuote);
  if (normQuote.length >= 4 && normPage.includes(normQuote)) {
    return {
      page: page.pageNumber,
      exactQuote: compactQuote,
      verifiedLevel: 'normalized'
    };
  }

  const qWords = tokenizeUniversal(compactQuote);
  if (qWords.length >= 3) {
    let matched = 0;
    for (const w of qWords) {
      if (normPage.includes(w)) matched++;
    }
    if (matched / qWords.length >= 0.85) {
      return {
        page: page.pageNumber,
        exactQuote: compactQuote,
        verifiedLevel: 'normalized'
      };
    }
  }

  const tightPage = normPage.replace(/\s+/g, '');
  const tightQuote = normQuote.replace(/\s+/g, '');
  if (tightQuote.length >= 6) {
    let hits = 0;
    const totalBigrams = tightQuote.length - 1;
    for (let i = 0; i < totalBigrams; i++) {
      if (tightPage.includes(tightQuote.slice(i, i + 2))) hits++;
    }
    if (hits / totalBigrams >= 0.85) {
      return {
        page: page.pageNumber,
        exactQuote: compactQuote,
        verifiedLevel: 'normalized'
      };
    }
  }

  return null;
}

function parseAIJson(raw: string): {
  found: boolean;
  summary: string;
  matches: Array<{ page: number; exactQuote: string }>;
} {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const jsonText = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(jsonText);
  return {
    found: Boolean(parsed.found),
    summary: typeof parsed.summary === 'string' ? parsed.summary : '',
    matches: Array.isArray(parsed.matches) ? parsed.matches : []
  };
}

export async function searchWithStrictAI(
  settings: AISettings,
  pages: PageRecord[],
  question: string,
  batchOffset = 0,
  batchSize = 35
): Promise<StrictAIResult> {
  const nonEmptyPages = pages.filter((p) => p.text.trim().length > 0);
  if (nonEmptyPages.length === 0) {
    return {
      found: false,
      summary:
        'No extracted text found. If this is a scanned PDF, use "Direct Full PDF (Gemini)" mode or enable AI Vision during Upload.',
      matches: [],
      checkedPages: []
    };
  }

  const ordered = rankPagesForAI(nonEmptyPages, question);
  const candidatePages = ordered.slice(batchOffset, batchOffset + batchSize);
  const checkedPages = candidatePages.map((p) => p.pageNumber);

  if (candidatePages.length === 0) {
    return {
      found: false,
      summary: 'No more pages left to check.',
      matches: [],
      checkedPages: []
    };
  }

  try {
    const raw = await callAIStrictSearch(settings, question, candidatePages);
    const parsed = parseAIJson(raw);

    if (!parsed.found) {
      return {
        found: false,
        summary: parsed.summary || 'Not found in the checked PDF pages.',
        matches: [],
        checkedPages
      };
    }

    const verifiedMatches: VerifiedMatch[] = [];
    for (const m of parsed.matches) {
      const targetPage = candidatePages.find((p) => p.pageNumber === Number(m.page));
      if (!targetPage || !m.exactQuote) continue;
      const verified = verifyQuoteOnPage(targetPage, m.exactQuote);
      if (verified) verifiedMatches.push(verified);
    }

    if (verifiedMatches.length === 0) {
      return {
        found: false,
        summary:
          'Blocked: The AI response could not be 100% verified against the exact text in these PDF pages.',
        matches: [],
        checkedPages,
        hallucinationBlocked: true
      };
    }

    return {
      found: true,
      summary: parsed.summary,
      matches: verifiedMatches,
      checkedPages
    };
  } catch (err) {
    return {
      found: false,
      summary: 'AI API Error. Please check your Settings and API Key.',
      matches: [],
      checkedPages,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

export async function searchAllPagesAuto(
  settings: AISettings,
  pages: PageRecord[],
  question: string,
  onProgress: (status: string) => void
): Promise<StrictAIResult> {
  const nonEmptyPages = pages.filter((p) => p.text.trim().length > 0);
  if (nonEmptyPages.length === 0) {
    return {
      found: false,
      summary:
        'No extracted text found. If this is a scanned PDF, use "Direct Full PDF (Gemini)" mode.',
      matches: [],
      checkedPages: []
    };
  }

  const ordered = rankPagesForAI(nonEmptyPages, question);
  const chunkSize = 40;
  const allChecked: number[] = [];
  const allMatches: VerifiedMatch[] = [];
  const summaries: string[] = [];

  for (let i = 0; i < ordered.length; i += chunkSize) {
    const batch = ordered.slice(i, i + chunkSize);
    const nums = batch.map((p) => p.pageNumber);
    allChecked.push(...nums);
    onProgress(`Scanning pages ${i + 1} to ${Math.min(i + chunkSize, ordered.length)} of ${ordered.length}...`);

    try {
      const raw = await callAIStrictSearch(settings, question, batch);
      const parsed = parseAIJson(raw);
      if (parsed.found) {
        const verifiedInBatch: VerifiedMatch[] = [];
        for (const m of parsed.matches) {
          const target = batch.find((p) => p.pageNumber === Number(m.page));
          if (!target || !m.exactQuote) continue;
          const v = verifyQuoteOnPage(target, m.exactQuote);
          if (v) verifiedInBatch.push(v);
        }
        if (verifiedInBatch.length > 0) {
          allMatches.push(...verifiedInBatch);
          if (parsed.summary) summaries.push(parsed.summary);
          return {
            found: true,
            summary: summaries.join(' '),
            matches: allMatches,
            checkedPages: allChecked
          };
        }
      }
    } catch (err) {
      return {
        found: false,
        summary: 'Stopped due to AI API error while scanning all pages.',
        matches: [],
        checkedPages: allChecked,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }

  return {
    found: false,
    summary: `Checked all ${ordered.length} pages. This topic was not found in the document.`,
    matches: [],
    checkedPages: allChecked
  };
}

export async function searchDirectFullPdf(
  settings: AISettings,
  pdfBytes: ArrayBuffer,
  pages: PageRecord[],
  totalPages: number,
  question: string
): Promise<StrictAIResult> {
  try {
    const raw = await callGeminiDirectPdfSearch(settings, question, pdfBytes);
    const parsed = parseAIJson(raw);

    if (!parsed.found) {
      return {
        found: false,
        summary: parsed.summary || 'Not found in the PDF.',
        matches: [],
        checkedPages: Array.from({ length: totalPages }, (_, i) => i + 1)
      };
    }

    const verifiedMatches: VerifiedMatch[] = [];
    for (const m of parsed.matches) {
      const pageNum = Number(m.page);
      if (pageNum < 1 || pageNum > totalPages || !m.exactQuote) continue;
      const targetPage = pages.find((p) => p.pageNumber === pageNum);
      if (targetPage && targetPage.text.trim().length > 15) {
        const verified = verifyQuoteOnPage(targetPage, m.exactQuote);
        if (verified) verifiedMatches.push(verified);
      } else {
        verifiedMatches.push({
          page: pageNum,
          exactQuote: m.exactQuote.trim(),
          verifiedLevel: 'normalized'
        });
      }
    }

    if (verifiedMatches.length === 0) {
      return {
        found: false,
        summary:
          'Blocked: The AI response could not be verified against the PDF pages.',
        matches: [],
        checkedPages: Array.from({ length: totalPages }, (_, i) => i + 1),
        hallucinationBlocked: true
      };
    }

    return {
      found: true,
      summary: parsed.summary,
      matches: verifiedMatches,
      checkedPages: Array.from({ length: totalPages }, (_, i) => i + 1)
    };
  } catch (err) {
    return {
      found: false,
      summary: 'Direct PDF Search Error.',
      matches: [],
      checkedPages: [],
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
