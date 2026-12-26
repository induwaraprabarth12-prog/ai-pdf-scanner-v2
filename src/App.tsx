import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FilePicker } from '@capawesome/capacitor-file-picker';
import {
  AI_PROVIDERS,
  WORLD_LANGUAGES,
  loadSettings,
  saveSettings,
  testAIConnection
} from './aiProviders';
import {
  ProcessProgress,
  base64ToArrayBuffer,
  fileToDataUrl,
  processPdfBytes,
  processPhotoDataUrls,
  renderPdfPageToCanvas
} from './pdfEngine';
import { searchWithStrictAI } from './searchEngine';
import {
  AISettings,
  DocumentRecord,
  PageRecord,
  StrictAIResult,
  deleteDocument,
  getAllDocuments,
  getPagesByDocId,
  saveDocumentAndPages
} from './storage';

type Tab = 'search' | 'upload' | 'viewer' | 'settings';

export default function App() {
  const [tab, setTab] = useState<Tab>('search');
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [pages, setPages] = useState<PageRecord[]>([]);

  const [scanImagesWithAI, setScanImagesWithAI] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(0);
  const [processing, setProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<ProcessProgress | null>(null);

  const [query, setQuery] = useState<string>('');
  const [aiResult, setAiResult] = useState<StrictAIResult | null>(null);
  const [searching, setSearching] = useState<boolean>(false);
  const [batchOffset, setBatchOffset] = useState<number>(0);

  const [viewerPage, setViewerPage] = useState<number>(1);
  const [viewerScale, setViewerScale] = useState<number>(1.3);
  const [highlightedQuote, setHighlightedQuote] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [settings, setSettings] = useState<AISettings>(() => loadSettings());
  const [testMsg, setTestMsg] = useState<string>('');
  const [testingKey, setTestingKey] = useState<boolean>(false);

  async function refreshDocs(selectId?: string) {
    const all = await getAllDocuments();
    setDocs(all);
    const chosen = selectId
      ? all.find((d) => d.id === selectId) || all[0] || null
      : all[0] || null;
    setActiveDoc(chosen);
    if (chosen) {
      const loaded = await getPagesByDocId(chosen.id);
      setPages(loaded);
      setViewerPage(loaded[0]?.pageNumber || 1);
    } else {
      setPages([]);
    }
  }

  useEffect(() => {
    refreshDocs();
  }, []);

  useEffect(() => {
    if (tab !== 'viewer' || !activeDoc) return;
    if (activeDoc.type === 'pdf' && activeDoc.pdfBytes && canvasRef.current) {
      renderPdfPageToCanvas(activeDoc.pdfBytes, viewerPage, canvasRef.current, viewerScale);
    }
  }, [tab, activeDoc, viewerPage, viewerScale]);

  async function saveProcessedPdf(bytes: ArrayBuffer, fileName: string) {
    const docId = `pdf_${Date.now()}`;
    const res = await processPdfBytes(
      bytes,
      docId,
      settings,
      scanImagesWithAI,
      startPage,
      endPage,
      setProgress
    );
    const doc: DocumentRecord = {
      id: docId,
      name: fileName,
      type: 'pdf',
      totalPages: res.totalPages,
      createdAt: Date.now(),
      pdfBytes: res.pdfBytes
    };
    await saveDocumentAndPages(doc, res.pages);
    await refreshDocs(docId);
    setTab('search');
  }

  async function saveProcessedPhotos(dataUrls: string[]) {
    const docId = `photos_${Date.now()}`;
    const extracted = await processPhotoDataUrls(dataUrls, docId, settings, setProgress);
    const doc: DocumentRecord = {
      id: docId,
      name: `Photos (${dataUrls.length} pages)`,
      type: 'photos',
      totalPages: extracted.length,
      createdAt: Date.now()
    };
    await saveDocumentAndPages(doc, extracted);
    await refreshDocs(docId);
    setTab('search');
  }

  async function onPickPdfClick() {
    if (Capacitor.isNativePlatform()) {
      setProcessing(true);
      try {
        const picked = await FilePicker.pickFiles({
          types: ['application/pdf'],
          limit: 1,
          readData: true
        });
        const file = picked.files[0];
        if (!file) return;
        if (!file.data) throw new Error('Could not read PDF file data.');
        const bytes = base64ToArrayBuffer(file.data);
        await saveProcessedPdf(bytes, file.name || 'document.pdf');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.toLowerCase().includes('cancel')) {
          alert(`PDF Error: ${msg}`);
        }
      } finally {
        setProcessing(false);
        setProgress(null);
      }
    } else {
      pdfInputRef.current?.click();
    }
  }

  async function onPickPhotosClick() {
    if (Capacitor.isNativePlatform()) {
      setProcessing(true);
      try {
        const picked = await FilePicker.pickFiles({
          types: ['image/*'],
          limit: 0,
          readData: true
        });
        if (!picked.files || picked.files.length === 0) return;
        const dataUrls = picked.files
          .filter((f) => Boolean(f.data))
          .map((f) =>
            f.data!.startsWith('data:')
              ? f.data!
              : `data:${f.mimeType || 'image/jpeg'};base64,${f.data}`
          );
        if (dataUrls.length === 0) throw new Error('Could not read selected photos.');
        await saveProcessedPhotos(dataUrls);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.toLowerCase().includes('cancel')) {
          alert(`Photo Error: ${msg}`);
        }
      } finally {
        setProcessing(false);
        setProgress(null);
      }
    } else {
      photoInputRef.current?.click();
    }
  }

  async function handleWebPdfUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const bytes = await file.arrayBuffer();
      await saveProcessedPdf(bytes, file.name);
    } catch (err) {
      alert(`PDF Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProcessing(false);
      setProgress(null);
      e.target.value = '';
    }
  }

  async function handleWebPhotosUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    setProcessing(true);
    try {
      const dataUrls = await Promise.all(files.map((f) => fileToDataUrl(f)));
      await saveProcessedPhotos(dataUrls);
    } catch (err) {
      alert(`Photo Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProcessing(false);
      setProgress(null);
      e.target.value = '';
    }
  }

  async function handleAskAI(offset = 0) {
    if (!query.trim()) return;
    setSearching(true);
    setBatchOffset(offset);
    try {
      const res = await searchWithStrictAI(settings, pages, query, offset, 8);
      setAiResult(res);
    } finally {
      setSearching(false);
    }
  }

  function openPageInViewer(pageNum: number, quote = '') {
    setViewerPage(pageNum);
    setHighlightedQuote(quote);
    setTab('viewer');
  }

  function handleProviderChange(providerId: string) {
    const preset = AI_PROVIDERS.find((p) => p.id === providerId);
    if (!preset) return;
    const updated: AISettings = {
      ...settings,
      providerId: preset.id,
      protocol: preset.protocol,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel
    };
    setSettings(updated);
    saveSettings(updated);
  }

  function updateField<K extends keyof AISettings>(key: K, val: AISettings[K]) {
    const updated = { ...settings, [key]: val };
    setSettings(updated);
    saveSettings(updated);
  }

  async function handleTestKey() {
    setTestingKey(true);
    setTestMsg('Testing connection...');
    try {
      const reply = await testAIConnection(settings);
      setTestMsg(`Success! AI replied: ${reply}`);
    } catch (err) {
      setTestMsg(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setTestingKey(false);
    }
  }

  const preset = AI_PROVIDERS.find((p) => p.id === settings.providerId);
  const currentPageData = pages.find((p) => p.pageNumber === viewerPage);
  const isCustomPdfLang =
    settings.pdfLanguage !== 'Auto-Detect' && !WORLD_LANGUAGES.includes(settings.pdfLanguage);
  const isCustomChatLang =
    settings.chatLanguage !== 'Same as Question (Auto)' &&
    !WORLD_LANGUAGES.includes(settings.chatLanguage);

  return (
    <div className="app-shell">
      <header className="header">
        <h1>AI PDF & Photo Scanner</h1>
        <div className="muted">
          {activeDoc
            ? `${activeDoc.name} (${activeDoc.totalPages} pages)`
            : 'Upload any PDF or Photos (All World Languages)'}
        </div>
      </header>

      <main className="content">
        {tab === 'search' && (
          <>
            <div className="card">
              <h2>Language Settings (PDF & Chat)</h2>
              <div className="row">
                <div>
                  <label>PDF / Photo Language</label>
                  <select
                    value={isCustomPdfLang ? '__custom__' : settings.pdfLanguage}
                    onChange={(e) =>
                      updateField(
                        'pdfLanguage',
                        e.target.value === '__custom__' ? '' : e.target.value
                      )
                    }
                  >
                    <option value="Auto-Detect">Auto-Detect (Any Language)</option>
                    {WORLD_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                    <option value="__custom__">Other (Type Any Language)</option>
                  </select>
                  {isCustomPdfLang && (
                    <input
                      type="text"
                      style={{ marginTop: 6 }}
                      value={settings.pdfLanguage}
                      onChange={(e) => updateField('pdfLanguage', e.target.value)}
                      placeholder="Type PDF language..."
                    />
                  )}
                </div>

                <div>
                  <label>Chat / Reply Language</label>
                  <select
                    value={isCustomChatLang ? '__custom__' : settings.chatLanguage}
                    onChange={(e) =>
                      updateField(
                        'chatLanguage',
                        e.target.value === '__custom__' ? '' : e.target.value
                      )
                    }
                  >
                    <option value="Same as Question (Auto)">Same as Question (Auto)</option>
                    {WORLD_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                    <option value="__custom__">Other (Type Any Language)</option>
                  </select>
                  {isCustomChatLang && (
                    <input
                      type="text"
                      style={{ marginTop: 6 }}
                      value={settings.chatLanguage}
                      onChange={(e) => updateField('chatLanguage', e.target.value)}
                      placeholder="Type reply language..."
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <h2>Ask About Your PDF / Photos</h2>
              <textarea
                dir="auto"
                placeholder="Describe what you are looking for in any language..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 10 }}
                disabled={searching || pages.length === 0}
                onClick={() => handleAskAI(0)}
              >
                {searching ? 'Checking Document...' : 'Strict AI Search'}
              </button>
              {pages.length === 0 && (
                <p className="muted" style={{ marginTop: 8 }}>
                  First, go to the <b>Upload</b> tab to add a PDF or Photos, and configure your API key in <b>Settings</b>.
                </p>
              )}
            </div>

            {aiResult && (
              <div className="card">
                <h2>{aiResult.found ? 'Found in Document' : 'Not Found / Unverified'}</h2>
                <p dir="auto" style={{ fontSize: 14, lineHeight: 1.6, margin: '6px 0' }}>
                  {aiResult.summary}
                </p>
                {aiResult.checkedPages.length > 0 && (
                  <div className="muted">Checked pages: {aiResult.checkedPages.join(', ')}</div>
                )}
                {aiResult.error && (
                  <div className="muted" style={{ color: '#fca5a5', marginTop: 6 }}>
                    {aiResult.error}
                  </div>
                )}

                {aiResult.matches.map((m, i) => (
                  <div key={i} className="quote-box" dir="auto">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>Page {m.page}</strong>
                      <span className="muted">
                        {m.verifiedLevel === 'exact' ? '100% Exact Verified' : 'Verified Match'}
                      </span>
                    </div>
                    <p style={{ margin: '6px 0' }}>"{m.exactQuote}"</p>
                    <button
                      className="btn btn-success"
                      style={{ width: '100%', padding: 8 }}
                      onClick={() => openPageInViewer(m.page, m.exactQuote)}
                    >
                      Open Page {m.page}
                    </button>
                  </div>
                ))}

                {pages.length > batchOffset + 8 && (
                  <button
                    className="btn btn-secondary"
                    style={{ width: '100%', marginTop: 10 }}
                    disabled={searching}
                    onClick={() => handleAskAI(batchOffset + 8)}
                  >
                    Check Next 8 Pages
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'upload' && (
          <>
            <div className="card">
              <h2>Upload PDF or Photos</h2>
              <label>PDF / Photo Document Language (for AI Vision OCR)</label>
              <select
                value={isCustomPdfLang ? '__custom__' : settings.pdfLanguage}
                onChange={(e) =>
                  updateField(
                    'pdfLanguage',
                    e.target.value === '__custom__' ? '' : e.target.value
                  )
                }
              >
                <option value="Auto-Detect">Auto-Detect (Any Language)</option>
                {WORLD_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
                <option value="__custom__">Other (Type Any Language)</option>
              </select>
              {isCustomPdfLang && (
                <input
                  type="text"
                  style={{ marginTop: 6 }}
                  value={settings.pdfLanguage}
                  onChange={(e) => updateField('pdfLanguage', e.target.value)}
                  placeholder="Type PDF language..."
                />
              )}

              <label>Scanned PDF Pages (if no selectable text)</label>
              <select
                value={scanImagesWithAI ? 'yes' : 'no'}
                onChange={(e) => setScanImagesWithAI(e.target.value === 'yes')}
              >
                <option value="yes">Use AI Vision API for scanned/image pages</option>
                <option value="no">Digital text PDFs only (0 OCR API calls)</option>
              </select>

              <div className="row">
                <div>
                  <label>Start Page</label>
                  <input
                    type="number"
                    min={1}
                    value={startPage}
                    onChange={(e) => setStartPage(Number(e.target.value) || 1)}
                  />
                </div>
                <div>
                  <label>End Page (0 = All Pages)</label>
                  <input
                    type="number"
                    min={0}
                    value={endPage}
                    onChange={(e) => setEndPage(Number(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="row" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={processing}
                  onClick={onPickPdfClick}
                >
                  Upload PDF
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={processing}
                  onClick={onPickPhotosClick}
                >
                  Upload Photos (AI Vision)
                </button>
              </div>

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf"
                hidden
                onChange={handleWebPdfUpload}
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={handleWebPhotosUpload}
              />

              {processing && progress && (
                <div style={{ marginTop: 12 }}>
                  <div className="muted">{progress.status}</div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <h2>Saved Documents ({docs.length})</h2>
              {docs.length === 0 && <p className="muted">No documents saved yet.</p>}
              {docs.map((d) => (
                <div key={d.id} className={`doc-item ${activeDoc?.id === d.id ? 'active' : ''}`}>
                  <div
                    style={{ cursor: 'pointer', flex: 1 }}
                    onClick={async () => {
                      setActiveDoc(d);
                      const loaded = await getPagesByDocId(d.id);
                      setPages(loaded);
                      setViewerPage(loaded[0]?.pageNumber || 1);
                      setAiResult(null);
                    }}
                  >
                    <strong>{d.name}</strong>
                    <div className="muted">
                      {d.totalPages} pages • {d.type.toUpperCase()}
                    </div>
                  </div>
                  <button
                    className="btn btn-danger"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={async () => {
                      await deleteDocument(d.id);
                      await refreshDocs();
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'viewer' && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2>Page {viewerPage} / {activeDoc?.totalPages || 0}</h2>
              <div className="row" style={{ flex: '0 0 auto' }}>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '6px 10px' }}
                  disabled={viewerPage <= 1}
                  onClick={() => setViewerPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ padding: '6px 10px' }}
                  disabled={!activeDoc || viewerPage >= activeDoc.totalPages}
                  onClick={() => setViewerPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>

            {highlightedQuote && (
              <div className="quote-box" dir="auto" style={{ marginBottom: 10 }}>
                <strong>Matched Quote:</strong> {highlightedQuote}
              </div>
            )}

            {activeDoc?.type === 'pdf' && (
              <>
                <div className="row" style={{ marginBottom: 8 }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setViewerScale((s) => Math.max(0.8, s - 0.25))}
                  >
                    Zoom Out
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setViewerScale((s) => Math.min(2.5, s + 0.25))}
                  >
                    Zoom In
                  </button>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <canvas ref={canvasRef} className="viewer-canvas" />
                </div>
              </>
            )}

            {activeDoc?.type === 'photos' && currentPageData?.imageDataUrl && (
              <img src={currentPageData.imageDataUrl} alt={`Page ${viewerPage}`} className="viewer-canvas" />
            )}

            {currentPageData && (
              <div style={{ marginTop: 12 }}>
                <label>Extracted Page Text ({currentPageData.sourceType})</label>
                <div className="quote-box" dir="auto" style={{ borderColor: '#38bdf8', whiteSpace: 'pre-wrap' }}>
                  {currentPageData.text || '(No text extracted)'}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="card">
            <h2>AI API Settings (Global & Future APIs)</h2>
            <p className="muted">
              Your API key is stored locally on this device only. Select any global provider or choose Custom to enter any future API.
            </p>

            <label>AI Provider</label>
            <select value={settings.providerId} onChange={(e) => handleProviderChange(e.target.value)}>
              {AI_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {preset && <div className="muted" style={{ marginTop: 4 }}>{preset.notes}</div>}

            <label>API Protocol</label>
            <select
              value={settings.protocol}
              onChange={(e) => updateField('protocol', e.target.value as AISettings['protocol'])}
            >
              <option value="openai">OpenAI-Compatible (OpenRouter, Groq, DeepSeek, Custom...)</option>
              <option value="gemini">Google Gemini Native</option>
              <option value="anthropic">Anthropic Claude Native</option>
            </select>

            <label>Base URL</label>
            <input
              type="url"
              value={settings.baseUrl}
              onChange={(e) => updateField('baseUrl', e.target.value)}
            />

            <label>Model Name (Editable for any new/future model)</label>
            <input
              type="text"
              value={settings.model}
              onChange={(e) => updateField('model', e.target.value)}
            />
            {preset && preset.suggestedModels.length > 0 && (
              <div className="row" style={{ marginTop: 6 }}>
                {preset.suggestedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: 11, padding: '5px 8px' }}
                    onClick={() => updateField('model', m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            <label>API Key</label>
            <input
              type="password"
              value={settings.apiKey}
              onChange={(e) => updateField('apiKey', e.target.value)}
              placeholder="Paste your API key here..."
            />

            {settings.providerId === 'custom' && (
              <>
                <label>Custom Header Name (Optional - Default: Authorization)</label>
                <input
                  type="text"
                  value={settings.customHeaderName || ''}
                  onChange={(e) => updateField('customHeaderName', e.target.value)}
                  placeholder="e.g., x-api-key"
                />
                <label>Header Prefix (Default: Bearer )</label>
                <input
                  type="text"
                  value={settings.customHeaderPrefix ?? 'Bearer '}
                  onChange={(e) => updateField('customHeaderPrefix', e.target.value)}
                />
              </>
            )}

            <button
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 14 }}
              disabled={testingKey}
              onClick={handleTestKey}
            >
              {testingKey ? 'Testing...' : 'Test API Key'}
            </button>
            {testMsg && <p style={{ fontSize: 13, marginTop: 8 }}>{testMsg}</p>}
          </div>
        )}
      </main>

      <nav className="bottom-nav">
        <button className={`nav-btn ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>
          <span>🔍</span><span>AI Search</span>
        </button>
        <button className={`nav-btn ${tab === 'upload' ? 'active' : ''}`} onClick={() => setTab('upload')}>
          <span>📥</span><span>Upload</span>
        </button>
        <button className={`nav-btn ${tab === 'viewer' ? 'active' : ''}`} onClick={() => setTab('viewer')}>
          <span>📖</span><span>Page View</span>
        </button>
        <button className={`nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          <span>⚙️</span><span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
