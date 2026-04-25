import { useState, useEffect, useRef } from "react";
import * as api from "../../api";
import type { UploadedFile } from "../../types";

interface Props {
  onSelect: (fileId: number, filename: string) => void;
  onClose: () => void;
}

export function FilePickerModal({ onSelect, onClose }: Props) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listFiles().then(setFiles).catch(() => setError("Could not load files"));
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".xlsx")) { setError("Only .xlsx files are supported"); return; }
    setUploading(true);
    setError("");
    try {
      const result = await api.uploadFile(file);
      await api.listFiles().then(setFiles);
      setSelected(result.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function handleNext() {
    if (!selected) return;
    const file = files.find(f => f.id === selected);
    if (file) onSelect(selected, file.filename);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-600 rounded-xl w-96 shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <h2 className="text-slate-100 font-semibold">Step 1 of 2 — Choose File</h2>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl">×</button>
          </div>
          <p className="text-slate-400 text-sm mt-1">Select an existing file or upload a new .xlsx</p>
        </div>

        <div className="px-6 py-4 flex flex-col gap-2 max-h-72 overflow-y-auto">
          {files.length === 0 && !uploading && (
            <p className="text-slate-500 text-sm text-center py-4">No files uploaded yet</p>
          )}
          {files.map(f => (
            <button
              key={f.id}
              onClick={() => setSelected(f.id)}
              className={`text-left px-4 py-3 rounded-lg text-sm transition-colors border ${
                selected === f.id
                  ? "bg-indigo-900/50 border-indigo-500 text-indigo-300"
                  : "bg-slate-700/30 border-slate-600 text-slate-300 hover:border-slate-500"
              }`}
            >
              <span className="mr-2">📄</span>{f.filename}
            </button>
          ))}
        </div>

        {error && <p className="px-6 text-red-400 text-sm">{error}</p>}

        <div className="px-6 py-4 border-t border-slate-700 flex items-center justify-between gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="text-sm text-indigo-400 border border-dashed border-indigo-700 rounded-lg px-4 py-2 hover:bg-indigo-900/20 transition-colors disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "+ Upload New File"}
          </button>
          <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={handleUpload} />
          <button
            onClick={handleNext}
            disabled={!selected}
            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded-lg transition-colors font-medium"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
