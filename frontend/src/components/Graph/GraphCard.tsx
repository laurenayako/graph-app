import { useState, useEffect, useCallback, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import * as api from "../../api";
import type { Graph, GraphData } from "../../types";
import { DEFAULT_STYLE } from "../../types";

// Plotly margins — must stay in sync with the layout object below
const MARGIN = { t: 10, r: 10, b: 40, l: 50 };
const H_MARGIN = MARGIN.l + MARGIN.r; // space consumed by axes on left/right
const V_MARGIN = MARGIN.t + MARGIN.b; // space consumed by axes on top/bottom

const RATIO_VALUES: Record<string, number> = {
  "16:9": 9 / 16,
  "4:3": 3 / 4,
  "1:1": 1,
  "2:1": 1 / 2,
};

function plotHeightForWidth(containerWidth: number, aspectRatio: string): number {
  const ratio = RATIO_VALUES[aspectRatio] ?? 9 / 16;
  const plotW = Math.max(1, containerWidth - H_MARGIN);
  return Math.round(plotW * ratio) + V_MARGIN;
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixWithWhite(hex: string, amount: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const nr = Math.round(r + (255 - r) * amount);
  const ng = Math.round(g + (255 - g) * amount);
  const nb = Math.round(b + (255 - b) * amount);
  return `#${nr.toString(16).padStart(2, "0")}${ng.toString(16).padStart(2, "0")}${nb.toString(16).padStart(2, "0")}`;
}

function computeTrendline(x: number[], y: number[]) {
  const n = x.length;
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((a, xi, i) => a + xi * y[i], 0);
  const sumX2 = x.reduce((a, xi) => a + xi * xi, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  const xMin = Math.min(...x), xMax = Math.max(...x);
  return { x: [xMin, xMax], y: [slope * xMin + intercept, slope * xMax + intercept] };
}

const PLOTLY_TYPES: Record<string, Plotly.PlotType> = {
  Line: "scatter",
  Scatter: "scatter",
  Bar: "bar",
  Histogram: "histogram",
  Pie: "pie",
};

interface Props {
  graph: Graph;
  removeOutliers: boolean;
  standardizeRange: [number, number] | null;
  onEdit: () => void;
  onDelete: () => void;
}

function InlineEdit({ value, onSave, className }: { value: string; onSave: (v: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) inputRef.current?.select(); }, [editing]);

  function confirm() {
    setEditing(false);
    if (draft.trim() && draft.trim() !== value) onSave(draft.trim());
    else setDraft(value);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={confirm}
        onKeyDown={e => { if (e.key === "Enter") confirm(); if (e.key === "Escape") { setEditing(false); setDraft(value); } }}
        className="bg-slate-700 text-slate-100 rounded px-1 outline-none border border-indigo-500 w-full text-sm"
        onClick={e => e.stopPropagation()}
      />
    );
  }

  return (
    <span
      className={`cursor-text select-none ${className}`}
      onDoubleClick={e => { e.stopPropagation(); setEditing(true); }}
      title="Double-click to rename"
    >
      {value || "Untitled"}
    </span>
  );
}

export function GraphCard({ graph, removeOutliers, standardizeRange, onEdit, onDelete }: Props) {
  const [data, setData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hovered, setHovered] = useState(false);
  const [localGraph, setLocalGraph] = useState(graph);
  const [containerWidth, setContainerWidth] = useState(0);
  const plotRef = useRef<HTMLDivElement>(null);
  const plotId = `plot-${graph.id}`;

  // Track real container width so aspect ratio applies to the plot area only
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    setContainerWidth(el.clientWidth);
    const ro = new ResizeObserver(entries => setContainerWidth(entries[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { setLocalGraph(graph); }, [graph]);

  async function saveField(patch: Partial<Graph>) {
    const updated = { ...localGraph, ...patch };
    setLocalGraph(updated);
    await api.updateGraph(localGraph.id, patch);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = await api.getGraphData(localGraph.id, removeOutliers);
      setData(d);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [localGraph.id, removeOutliers]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (!plotRef.current || !data) return;

    const style = { ...DEFAULT_STYLE, ...localGraph.style_config };
    const type = PLOTLY_TYPES[localGraph.chart_type] ?? "scatter";

    let traces: Plotly.Data[];
    if (localGraph.chart_type === "Pie") {
      const firstY = localGraph.y_columns[0];
      traces = [{ type: "pie", labels: data.x as string[], values: data.y[firstY], name: firstY }];
    } else if (localGraph.chart_type === "Histogram") {
      traces = [{ type: "histogram", x: data.x, name: localGraph.x_column }];
    } else {
      const mode: Plotly.ScatterData["mode"] = localGraph.chart_type === "Line" ? "lines+markers" : "markers";
      traces = localGraph.y_columns.map(col => {
        const color = style.y_colors[col];
        return {
          type,
          mode,
          x: data.x,
          y: data.y[col],
          name: col,
          ...(color ? { marker: { color }, line: { color } } : {}),
        } as Plotly.Data;
      });

      if (localGraph.chart_type === "Scatter" && style.show_trendline) {
        const firstY = localGraph.y_columns[0];
        const xNums = (data.x as number[]);
        const yNums = data.y[firstY];
        if (xNums.length >= 2) {
          const tl = computeTrendline(xNums, yNums);
          traces.push({
            type: "scatter",
            mode: "lines",
            x: tl.x,
            y: tl.y,
            showlegend: false,
            line: { dash: "dash", color: style.text_color, width: 1.5 },
          } as Plotly.Data);
        }
      }
    }

    const yRange = standardizeRange
      ? standardizeRange
      : style.y_max != null ? [0, style.y_max] : undefined;

    const layout: Partial<Plotly.Layout> = {
      paper_bgcolor: "transparent",
      plot_bgcolor: style.bg_color,
      font: { color: style.text_color, size: 11 },
      margin: MARGIN,
      xaxis: {
        title: { text: localGraph.x_label },
        gridcolor: style.text_color.startsWith("#") ? hexToRgba(style.text_color, 0.15) : style.text_color,
        zerolinecolor: style.text_color.startsWith("#") ? hexToRgba(style.text_color, 0.3) : style.text_color,
        ...(style.x_max != null ? { range: [0, style.x_max] } : {}),
      },
      yaxis: {
        title: { text: localGraph.y_label },
        gridcolor: style.text_color.startsWith("#") ? hexToRgba(style.text_color, 0.15) : style.text_color,
        zerolinecolor: style.text_color.startsWith("#") ? hexToRgba(style.text_color, 0.3) : style.text_color,
        ...(yRange ? { range: yRange } : {}),
      },
      legend: { bgcolor: "transparent", font: { size: 10 } },
      autosize: true,
    };

    Plotly.react(plotRef.current, traces, layout, { displayModeBar: false, responsive: true });
  }, [data, localGraph, standardizeRange]);

  async function handleDownload() {
    if (!plotRef.current) return;
    const style = { ...DEFAULT_STYLE, ...localGraph.style_config };
    const GRAPH_W = 800;
    const GRAPH_H = plotHeightForWidth(GRAPH_W, style.aspect_ratio);
    const TITLE_H = 36;
    const bg = style.bg_color.startsWith("#") ? style.bg_color : DEFAULT_STYLE.bg_color;

    const chartUrl = await Plotly.toImage(plotRef.current, { format: "png", width: GRAPH_W, height: GRAPH_H });

    const tile = document.createElement("canvas");
    tile.width = GRAPH_W;
    tile.height = GRAPH_H + TITLE_H;
    const ctx = tile.getContext("2d")!;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, GRAPH_W, GRAPH_H + TITLE_H);

    ctx.fillStyle = style.text_color;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(localGraph.title || "Untitled", 16, TITLE_H / 2);

    await new Promise<void>(resolve => {
      const img = new Image();
      img.onload = () => { ctx.drawImage(img, 0, TITLE_H, GRAPH_W, GRAPH_H); resolve(); };
      img.src = chartUrl;
    });

    const link = document.createElement("a");
    link.download = `${localGraph.title || "graph"}.png`;
    link.href = tile.toDataURL("image/png");
    link.click();
  }

  const bgColor = (localGraph.style_config?.bg_color ?? DEFAULT_STYLE.bg_color).startsWith("#")
    ? localGraph.style_config?.bg_color ?? DEFAULT_STYLE.bg_color
    : DEFAULT_STYLE.bg_color;
  const cardBg = mixWithWhite(bgColor, 0.12);

  return (
    <div
      className="relative rounded-xl border border-slate-700 overflow-hidden group"
      style={{ backgroundColor: cardBg }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && (
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
          <button onClick={handleDownload} title="Download PNG" className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 text-xs transition-colors">↓</button>
          <button onClick={onEdit} title="Edit" className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 text-xs transition-colors">✎</button>
          <button onClick={onDelete} title="Delete" className="p-1.5 bg-red-900/50 hover:bg-red-900 rounded-lg text-red-300 text-xs transition-colors">✕</button>
        </div>
      )}

      <div className="px-4 pt-3 pb-1">
        <h3 className="text-slate-200 text-sm font-medium">
          <InlineEdit value={localGraph.title || "Untitled"} onSave={v => saveField({ title: v })} className="text-slate-200 text-sm font-medium" />
        </h3>
      </div>

      <div className="px-2 pb-2">
        {(() => {
          const ar = localGraph.style_config?.aspect_ratio ?? DEFAULT_STYLE.aspect_ratio;
          const h = containerWidth > 0 ? plotHeightForWidth(containerWidth, ar) : plotHeightForWidth(400, ar);
          const px = `${h}px`;
          return (
            <>
              {loading && <div style={{ height: px }} className="flex items-center justify-center text-slate-500 text-sm">Loading…</div>}
              {error && <div style={{ height: px }} className="flex items-center justify-center text-red-400 text-sm px-4 text-center">{error}</div>}
              <div ref={plotRef} id={plotId} style={{ width: "100%", height: px, display: loading || error ? "none" : "block" }} />
            </>
          );
        })()}
      </div>

      {/* Axis label editors */}
      {!loading && !error && (
        <div className="px-4 pb-3 flex items-center justify-between gap-2" style={{ color: (localGraph.style_config?.text_color ?? DEFAULT_STYLE.text_color) }}>
          <div className="flex items-center gap-1 text-xs opacity-70">
            <span>X:</span>
            <InlineEdit value={localGraph.x_label || localGraph.x_column} onSave={v => saveField({ x_label: v })} />
          </div>
          <div className="flex items-center gap-1 text-xs opacity-70">
            <span>Y:</span>
            <InlineEdit value={localGraph.y_label || localGraph.y_columns[0]} onSave={v => saveField({ y_label: v })} />
          </div>
        </div>
      )}
    </div>
  );
}
