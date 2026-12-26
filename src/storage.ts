export type ApiProtocol = 'gemini' | 'openai' | 'anthropic';

export interface AIProviderPreset {
  id: string;
  name: string;
  protocol: ApiProtocol;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  supportsVision: boolean;
  requiresKey: boolean;
  notes: string;
}

export interface AISettings {
  providerId: string;
  protocol: ApiProtocol;
  baseUrl: string;
  model: string;
  apiKey: string;
  customHeaderName?: string;
  customHeaderPrefix?: string;
  pdfLanguage: string;
  chatLanguage: string;
}

export interface PageRecord {
  id: string;
  docId: string;
  pageNumber: number;
  text: string;
  sourceType: 'pdf-text' | 'ai-vision';
  imageDataUrl?: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  type: 'pdf' | 'photos';
  totalPages: number;
  createdAt: number;
  pdfBytes?: ArrayBuffer;
}

export interface VerifiedMatch {
  page: number;
  exactQuote: string;
  verifiedLevel: 'exact' | 'normalized';
}

export interface StrictAIResult {
  found: boolean;
  summary: string;
  matches: VerifiedMatch[];
  checkedPages: number[];
  hallucinationBlocked?: boolean;
  error?: string;
}

const DB_NAME = 'ai_pdf_scanner_en_db_v1';
const DB_VERSION = 1;
const DOC_STORE = 'documents';
const PAGE_STORE = 'pages';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DOC_STORE)) {
        db.createObjectStore(DOC_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PAGE_STORE)) {
        const ps = db.createObjectStore(PAGE_STORE, { keyPath: 'id' });
        ps.createIndex('docId', 'docId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDocumentAndPages(
  doc: DocumentRecord,
  pages: PageRecord[]
): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DOC_STORE, PAGE_STORE], 'readwrite');
    tx.objectStore(DOC_STORE).put(doc);
    const ps = tx.objectStore(PAGE_STORE);
    for (const p of pages) ps.put(p);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllDocuments(): Promise<DocumentRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOC_STORE, 'readonly');
    const req = tx.objectStore(DOC_STORE).getAll();
    req.onsuccess = () => {
      const docs = (req.result as DocumentRecord[]).sort((a, b) => b.createdAt - a.createdAt);
      resolve(docs);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getPagesByDocId(docId: string): Promise<PageRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PAGE_STORE, 'readonly');
    const idx = tx.objectStore(PAGE_STORE).index('docId');
    const req = idx.getAll(IDBKeyRange.only(docId));
    req.onsuccess = () => {
      const pages = (req.result as PageRecord[]).sort((a, b) => a.pageNumber - b.pageNumber);
      resolve(pages);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteDocument(docId: string): Promise<void> {
  const db = await openDB();
  const pages = await getPagesByDocId(docId);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DOC_STORE, PAGE_STORE], 'readwrite');
    tx.objectStore(DOC_STORE).delete(docId);
    const ps = tx.objectStore(PAGE_STORE);
    for (const p of pages) ps.delete(p.id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
