import { useState, useEffect, useCallback, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import * as api from "../../api";
import type { Graph } from "../../types";
import { DEFAULT_STYLE } from "../../types";
import { GraphCard } from "../Graph/GraphCard";
import { FilePickerModal } from "../Modals/FilePickerModal";
import { ConfigureGraphModal } from "../Modals/ConfigureGraphModal";
import { useApp } from "../../store/AppContext";

interface Props {
  conversationId: number;
}

export function ConversationCanvas({ conversationId }: Props) {
  const { conversations } = useApp();
  const conv = conversations.find(c => c.id === conversationId);
  const [graphs, setGraphs] = useState<Graph[]>([]);
  const [removeOutliers, setRemoveOutliers] = useState(false);
  const [standardize, setStandardize] = useState(false);
  const [standardizeRange, setStandardizeRange] = useState<[number, number] | null>(null);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [configuring, setConfiguring] = useState<{ fileId: number; filename: string } | null>(null);
  const [editingGraph, setEditingGraph] = useState<Graph | null>(null);
  const [downloading, setDownloading] = useState(false);

  const loadGraphs = useCallback(async () => {
    const g = await api.listGraphs(conversationId);
    setGraphs(g);
  }, [conversationId]);

  useEffect(() => { loadGraphs(); }, [loadGraphs]);

  useEffect(() => {
    if (!standardize || graphs.length === 0) { setStandardizeRange(null); return; }
    Promise.all(graphs.map(g => api.getGraphData(g.id, removeOutliers))).then(results => {
      let min = Infinity;
      let max = -Infinity;
      for (const r of results) {
        if (r.y_min !== undefined && r.y_min < min) min = r.y_min;
        if (r.y_max !== undefined && r.y_max > max) max = r.y_max;
      }
      if (isFinite(min) && isFinite(max)) setStandardizeRange([min, max]);
    });
  }, [standardize, graphs, removeOutliers]);

  async function handleSaveGraph(config: Omit<Graph, "id" | "created_at" | "updated_at">) {
    if (editingGraph) {
      await api.updateGraph(editingGraph.id, config);
    } else {
      await api.createGraph(config);
    }
    setConfiguring(null);
    setEditingGraph(null);
    setShowFilePicker(false);
    await loadGraphs();
  }

  async function handleDelete(graphId: number) {
    await api.deleteGraph(graphId);
    await loadGraphs();
  }

  function handleEditGraph(graph: Graph) {
    setEditingGraph(graph);
    setConfiguring({ fileId: graph.file_id, filename: "existing file" });
  }

  async function handleDownloadAll(combined: boolean) {
    setDownloading(true);
    try {
      const GRAPH_W = 800;
      const TITLE_H = 36;
      const H_MARGIN = 60; // l:50 + r:10, must match GraphCard layout margins
      const V_MARGIN = 50; // t:10 + b:40
      const RATIO_VALUES: Record<string, number> = { "16:9": 9/16, "4:3": 3/4, "1:1": 1, "2:1": 1/2 };

      function chartHeight(g: Graph): number {
        const ar = g.style_config?.aspect_ratio ?? DEFAULT_STYLE.aspect_ratio;
        const ratio = RATIO_VALUES[ar] ?? 9/16;
        return Math.round((GRAPH_W - H_MARGIN) * ratio) + V_MARGIN;
      }

      // Build one tile (title bar + chart) per graph, respecting each graph's style
      const tiles: { url: string; h: number }[] = [];
      for (const g of graphs) {
        const el = document.getElementById(`plot-${g.id}`);
        if (!el) continue;

        const sc = { ...DEFAULT_STYLE, ...g.style_config };
        const bg = sc.bg_color.startsWith("#") ? sc.bg_color : DEFAULT_STYLE.bg_color;
        const textColor = sc.text_color;
        const graphH = chartHeight(g);
        const tileH = graphH + TITLE_H;

        const chartUrl = await Plotly.toImage(el, { format: "png", width: GRAPH_W, height: graphH });

        const tile = document.createElement("canvas");
        tile.width = GRAPH_W;
        tile.height = tileH;
        const ctx = tile.getContext("2d")!;

        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, GRAPH_W, tileH);

        ctx.fillStyle = textColor;
        ctx.font = "bold 18px system-ui, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(g.title || "Untitled", 16, TITLE_H / 2);

        await new Promise<void>(resolve => {
          const img = new Image();
          img.onload = () => { ctx.drawImage(img, 0, TITLE_H, GRAPH_W, graphH); resolve(); };
          img.src = chartUrl;
        });

        tiles.push({ url: tile.toDataURL("image/png"), h: tileH });
      }

      if (combined) {
        const cols = 2;
        const numRows = Math.ceil(tiles.length / cols);
        const pad = 16;

        // Each row is as tall as the taller of its two tiles
        const rowHeights = Array.from({ length: numRows }, (_, row) =>
          Math.max(tiles[row * 2]?.h ?? 0, tiles[row * 2 + 1]?.h ?? 0)
        );

        const canvasW = cols * GRAPH_W + (cols + 1) * pad;
        const canvasH = rowHeights.reduce((sum, h) => sum + h, 0) + (numRows + 1) * pad;

        const canvas = document.createElement("canvas");
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, canvasW, canvasH);

        await Promise.all(tiles.map((tile, i) => new Promise<void>(resolve => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const rowY = rowHeights.slice(0, row).reduce((sum, h) => sum + h + pad, pad);
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, pad + col * (GRAPH_W + pad), rowY, GRAPH_W, tile.h);
            resolve();
          };
          img.src = tile.url;
        })));

        const link = document.createElement("a");
        link.download = `${conv?.name ?? "graphs"}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      } else {
        for (let i = 0; i < tiles.length; i++) {
          const link = document.createElement("a");
          link.download = `${graphs[i].title || `graph-${i + 1}`}.png`;
          link.href = tiles[i].url;
          link.click();
          await new Promise(r => setTimeout(r, 300));
        }
      }
    } finally {
      setDownloading(false);
    }
  }

  if (!conv) return null;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-slate-700 bg-slate-800/50">
        <h1 className="text-slate-100 font-semibold">{conv.name}</h1>
        <div className="flex items-center gap-3">
          <Toggle label="Outliers" value={removeOutliers} onChange={setRemoveOutliers} />
          <Toggle label="Standardize" value={standardize} onChange={setStandardize} />
          <DownloadPageButton onDownload={handleDownloadAll} loading={downloading} />
        </div>
      </div>

      {/* Graph grid */}
      <div className="flex-1 overflow-y-auto h-0 p-6">
        <div className="grid grid-cols-2 gap-4">
          {graphs.map(g => (
            <GraphCard
              key={g.id}
              graph={g}
              removeOutliers={removeOutliers}
              standardizeRange={standardize ? standardizeRange : null}
              onEdit={() => handleEditGraph(g)}
              onDelete={() => handleDelete(g.id)}
            />
          ))}
          {/* Add graph cell */}
          <button
            onClick={() => setShowFilePicker(true)}
            className="h-64 flex items-center justify-center border border-dashed border-indigo-700 rounded-xl text-indigo-400 hover:bg-indigo-900/20 transition-colors text-sm font-medium"
          >
            + Add Graph
          </button>
        </div>
      </div>

      {/* Modals */}
      {showFilePicker && !configuring && (
        <FilePickerModal
          onSelect={(fileId, filename) => { setShowFilePicker(false); setConfiguring({ fileId, filename }); }}
          onClose={() => setShowFilePicker(false)}
        />
      )}
      {configuring && (
        <ConfigureGraphModal
          fileId={configuring.fileId}
          filename={configuring.filename}
          conversationId={conversationId}
          initial={editingGraph ?? undefined}
          onBack={() => { setConfiguring(null); setEditingGraph(null); setShowFilePicker(true); }}
          onClose={() => { setConfiguring(null); setEditingGraph(null); setShowFilePicker(false); }}
          onSave={handleSaveGraph}
        />
      )}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
        value
          ? "bg-indigo-900/60 border-indigo-600 text-indigo-300"
          : "bg-slate-700/50 border-slate-600 text-slate-400 hover:border-slate-500"
      }`}
    >
      {label} {value ? "●" : "○"}
    </button>
  );
}

function DownloadPageButton({ onDownload, loading }: { onDownload: (combined: boolean) => void; loading: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={loading}
        className="px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-700/50 border border-slate-600 text-slate-300 hover:border-slate-500 transition-colors disabled:opacity-50"
      >
        {loading ? "Downloading…" : "↓ Download Page"}
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-50 bg-slate-800 border border-slate-600 rounded-lg shadow-xl py-1 min-w-52">
          <button
            onClick={() => { onDownload(true); setOpen(false); }}
            className="w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
          >
            One combined image
          </button>
          <button
            onClick={() => { onDownload(false); setOpen(false); }}
            className="w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-slate-700"
          >
            Individual images
          </button>
        </div>
      )}
    </div>
  );
}
