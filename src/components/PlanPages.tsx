import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

const control = 'rounded p-2 hover:bg-white/10 disabled:opacity-40';
const zoomLevels = [1, 1.25, 1.5, 2, 2.5, 3, 4];

export default function PlanPages({ file }: { file: File }) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState('');
  const viewport = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number }>();

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const assets = `${import.meta.env.BASE_URL}pdf-assets/`;
    const task = getDocument({
      url,
      cMapUrl: `${assets}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${assets}standard_fonts/`,
      wasmUrl: `${assets}wasm/`,
    });
    let active = true;
    void task.promise.then(pdf => {
      if (active) setDocument(pdf);
    }).catch(() => {
      if (active) setError('This PDF could not be opened. Try another file.');
    });

    return () => {
      active = false;
      void task.destroy().catch(() => {});
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    element.focus({ preventScroll: true });
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || size.width <= 16 || size.height <= 16) return;
    let active = true;
    let task: RenderTask | undefined;
    setError('');

    void document.getPage(page).then(async pdfPage => {
      if (!active) return;
      const original = pdfPage.getViewport({ scale: 1 });
      const fit = Math.min((size.width - 16) / original.width, (size.height - 16) / original.height);
      const display = pdfPage.getViewport({ scale: fit * zoomLevels[zoom] });
      const density = Math.min(window.devicePixelRatio || 1, 4096 / Math.max(display.width, display.height));
      const raster = pdfPage.getViewport({ scale: display.scale * density });
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(raster.width));
      canvas.height = Math.max(1, Math.floor(raster.height));
      canvas.style.width = `${display.width}px`;
      canvas.style.height = `${display.height}px`;
      canvas.className = 'block bg-white';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Plan page ${page}`);

      task = pdfPage.render({ canvas, viewport: raster });
      await task.promise;
      if (active) sheet.current?.replaceChildren(canvas);
    }).catch(() => {
      if (active) setError('This page could not be displayed.');
    });

    return () => {
      active = false;
      task?.cancel();
    };
  }, [document, page, size, zoom]);

  const pageCount = document?.numPages ?? 0;
  const turnPage = (direction: number) => {
    if (!pageCount) return;
    setPage(current => Math.min(pageCount, Math.max(1, current + direction)));
    viewport.current?.scrollTo(0, 0);
  };

  return <div className="flex min-h-0 flex-1 flex-col" onKeyDown={event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    turnPage(event.key === 'ArrowLeft' ? -1 : 1);
  }}>
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-2 py-1">
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Previous page" aria-keyshortcuts="ArrowLeft" disabled={page <= 1} className={control} onClick={() => turnPage(-1)}><ChevronLeft size={16} /></button>
        <span aria-live="polite" className="min-w-12 text-center text-xs tabular-nums">{pageCount ? `${page} / ${pageCount}` : '—'}</span>
        <button type="button" aria-label="Next page" aria-keyshortcuts="ArrowRight" disabled={page >= pageCount} className={control} onClick={() => turnPage(1)}><ChevronRight size={16} /></button>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Zoom out" disabled={zoom === 0} className={control} onClick={() => setZoom(zoom - 1)}><Minus size={16} /></button>
        <button type="button" aria-label="Fit page" title="Fit page" disabled={zoom === 0} className={`${control} min-w-14 text-xs tabular-nums`} onClick={() => setZoom(0)}>{zoom === 0 ? 'Fit' : `${100 * zoomLevels[zoom]}%`}</button>
        <button type="button" aria-label="Zoom in" disabled={!pageCount || zoom === zoomLevels.length - 1} className={control} onClick={() => setZoom(zoom + 1)}><Plus size={16} /></button>
      </div>
    </div>
    {error ? <p role="alert" className="p-3 text-sm text-red-200">{error}</p> : !document && <p role="status" className="p-3 text-sm text-slate-300">Loading PDF…</p>}
    <div ref={viewport} role="region" tabIndex={0} aria-label="Plan page. Use left and right arrows to change pages. Drag to pan." className="min-h-0 flex-1 cursor-grab overflow-auto overscroll-contain bg-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange active:cursor-grabbing"
      onPointerDown={event => {
        if (event.pointerType === 'touch' || event.button !== 0) return;
        const element = event.currentTarget;
        element.focus({ preventScroll: true });
        element.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop };
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (start?.id !== event.pointerId) return;
        event.currentTarget.scrollTo(start.left + start.x - event.clientX, start.top + start.y - event.clientY);
      }}
      onLostPointerCapture={() => { drag.current = undefined; }}>
      <div ref={sheet} className="grid min-h-full w-max min-w-full place-items-center p-2" />
    </div>
  </div>;
}
