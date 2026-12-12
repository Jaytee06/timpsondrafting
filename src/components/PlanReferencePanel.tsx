import { lazy, Suspense, useState } from 'react';
import DropboxFileButton from './DropboxFileButton';

const PlanPages = lazy(() => import('./PlanPages'));

export default function PlanReferencePanel({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File>();
  const [choosing, setChoosing] = useState(true);
  const [revision, setRevision] = useState(0);

  const openPlan = async (selected: File) => {
    const header = await selected.slice(0, 5).text();
    if (header !== '%PDF-') throw new Error('Choose a valid PDF plan.');
    setFile(selected);
    setRevision(current => current + 1);
    setChoosing(false);
  };

  const buttonClass = 'shrink-0 rounded border border-white/20 px-3 py-2 text-xs font-semibold hover:border-orange';

  return <section id="viewer-plans" aria-labelledby="viewer-plans-title" className="flex h-full min-h-0 flex-col bg-slate-900">
    <header className="flex flex-wrap items-center gap-2 border-b border-white/10 p-2 sm:p-3">
      <div className="min-w-0 flex-1 basis-32">
        <h2 id="viewer-plans-title" className="text-sm font-semibold">PDF plans</h2>
        {file && <p title={file.name} className="truncate text-xs text-slate-300">{file.name}</p>}
      </div>
      {file && <button type="button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)} className={buttonClass}>Change PDF</button>}
      <button type="button" onClick={onClose} className={buttonClass}>Hide plans</button>
    </header>
    <div className={choosing ? 'max-h-full shrink-0 overflow-y-auto border-b border-white/10 p-3' : 'hidden'}>
      <DropboxFileButton kind="plan" onFile={openPlan} />
    </div>
    {file && <Suspense fallback={<p role="status" className="p-3 text-sm text-slate-300">Loading PDF…</p>}>
      <PlanPages key={revision} file={file} />
    </Suspense>}
  </section>;
}
