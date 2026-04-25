import { useState, useEffect } from "react";
import { useDroppable, useDraggable, DndContext, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import * as api from "../../api";
import type { ColumnInfo, Graph, StyleConfig } from "../../types";
import { DEFAULT_STYLE } from "../../types";

const CHART_TYPES = ["Line", "Scatter", "Bar", "Histogram", "Pie"] as const;
type ChartType = (typeof CHART_TYPES)[number];

const ASPECT_RATIOS: StyleConfig["aspect_ratio"][] = ["16:9", "4:3", "1:1", "2:1"];

function getIncompatibleReason(type: ChartType, xType: string | null, yCount: number): string | null {
  if (type === "Scatter" && xType === "str") return "X axis must be numeric";
  if (type === "Histogram" && xType !== null && xType !== "str") return "X axis should be categorical";
  if (type === "Pie" && yCount > 1) return "Pie needs only 1 Y column";
  return null;
}

function DraggableChip({ col, type, coerced }: { col: string; type: string; coerced: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: col, data: { col } });
  const typeColor = type === "str" ? "text-amber-400" : "text-emerald-400";
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`flex items-center justify-between gap-2 bg-slate-700 px-3 py-1.5 rounded-lg text-sm cursor-grab select-none transition-opacity ${isDragging ? "opacity-30" : "hover:bg-slate-600"}`}
    >
      <span className="text-slate-200">{col}</span>
      <span className={`text-xs ${typeColor}`}>{coerced ? `→${type}` : type}</span>
    </div>
  );
}

function DropZone({ id, label, hint, children }: { id: string; label: string; hint: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div>
      <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">{label} <span className="text-slate-600 normal-case">{hint}</span></p>
      <div ref={setNodeRef} className={`min-h-12 border border-dashed rounded-lg p-2 flex flex-wrap gap-1.5 transition-colors ${isOver ? "border-indigo-400 bg-indigo-900/20" : "border-slate-600"}`}>
        {children}
      </div>
    </div>
  );
}

function SlotChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="flex items-center gap-1 bg-indigo-900/70 text-indigo-300 px-2 py-0.5 rounded text-sm">
      {label}
      <button onClick={onRemove} className="text-indigo-400 hover:text-indigo-200 text-xs ml-0.5">✕</button>
    </span>
  );
}

interface Props {
  fileId: number;
  filename: string;
  onBack: () => void;
  onClose: () => void;
  onSave: (config: Omit<Graph, "id" | "created_at" | "updated_at">) => void;
  conversationId: number;
  initial?: Graph;
}

export function ConfigureGraphModal({ fileId, filename, onBack, onClose, onSave, conversationId, initial }: Props) {
  const [activeTab, setActiveTab] = useState<"configure" | "appearance">("configure");

  // Configure tab state
  const [colInfo, setColInfo] = useState<ColumnInfo | null>(null);
  const [chartType, setChartType] = useState<ChartType>((initial?.chart_type as ChartType) ?? "Line");
  const [xColumn, setXColumn] = useState<string | null>(initial?.x_column ?? null);
  const [yColumns, setYColumns] = useState<string[]>(initial?.y_columns ?? []);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [xLabel, setXLabel] = useState(initial?.x_label ?? "");
  const [yLabel, setYLabel] = useState(initial?.y_label ?? "");
  const [error, setError] = useState("");

  // Appearance tab state
  const [styleConfig, setStyleConfig] = useState<StyleConfig>({ ...DEFAULT_STYLE, ...initial?.style_config });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    api.getFileColumns(fileId).then(info => {
      setColInfo(info);
      if (!initial) {
        const cols = info.columns;
        if (cols.length > 0) setXLabel(cols[0]);
        if (cols.length > 1) setYLabel(cols[1]);
      }
    }).catch(() => setError("Could not load columns"));
  }, [fileId, initial]);

  const assignedCols = new Set([...(xColumn ? [xColumn] : []), ...yColumns]);
  const availableCols = colInfo?.columns.filter(c => !assignedCols.has(c)) ?? [];
  const xType = xColumn && colInfo ? (colInfo.column_types[xColumn]?.type ?? null) : null;

  function handleDragEnd(e: DragEndEvent) {
    const col = (e.active.data.current as { col: string }).col;
    const dest = e.over?.id as string | undefined;
    if (!dest) return;
    if (dest === "x-zone") { setXColumn(col); setYColumns(prev => prev.filter(c => c !== col)); }
    else if (dest === "y-zone") { if (!yColumns.includes(col)) setYColumns(prev => [...prev, col]); if (xColumn === col) setXColumn(null); }
  }

  function setYColor(col: string, color: string) {
    setStyleConfig(s => ({ ...s, y_colors: { ...s.y_colors, [col]: color } }));
  }

  function handleSave() {
    if (!xColumn) { setError("Please assign an X axis column"); setActiveTab("configure"); return; }
    if (yColumns.length === 0) { setError("Please assign at least one Y axis column"); setActiveTab("configure"); return; }
    onSave({
      conversation_id: conversationId,
      file_id: fileId,
      chart_type: chartType,
      x_column: xColumn,
      y_columns: yColumns,
      title: title || yColumns.join(", "),
      x_label: xLabel || xColumn,
      y_label: yLabel || yColumns[0],
      column_config: colInfo?.column_types ?? {},
      style_config: styleConfig,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-600 rounded-xl w-[560px] max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-slate-100 font-semibold">Edit Graph</h2>
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="text-xs text-indigo-400 bg-indigo-900/30 px-3 py-1 rounded-full hover:bg-indigo-900/50 transition-colors">
              ✎ {filename}
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-xl">×</button>
          </div>
        </div>

        {/* Tab bar */}
        <div className="flex items-center border-b border-slate-700 px-6">
          <div className="flex flex-1">
            {(["configure", "appearance"] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? "border-indigo-500 text-indigo-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          {activeTab === "appearance" && (
            <button
              onClick={() => setStyleConfig({ ...DEFAULT_STYLE })}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors py-1 px-2 rounded hover:bg-slate-700"
              title="Reset all appearance settings to defaults"
            >
              Reset to default
            </button>
          )}
        </div>

        {/* Configure tab */}
        {activeTab === "configure" && (
          <div className="px-6 py-5 flex flex-col gap-5">
            {/* Chart type */}
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Chart Type</p>
              <div className="flex flex-wrap gap-2">
                {CHART_TYPES.map(t => {
                  const reason = getIncompatibleReason(t, xType, yColumns.length);
                  const disabled = !!reason;
                  return (
                    <button
                      key={t}
                      onClick={() => !disabled && setChartType(t)}
                      disabled={disabled}
                      title={reason ?? undefined}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
                        disabled ? "border-slate-700 text-slate-600 cursor-not-allowed bg-slate-900/50"
                        : chartType === t ? "border-indigo-500 bg-indigo-900/60 text-indigo-300"
                        : "border-slate-600 bg-slate-700/30 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      {t}
                      {disabled && <span className="block text-xs font-normal opacity-70 mt-0.5">{reason}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Columns + Drop zones */}
            {colInfo ? (
              <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
                <div className="flex gap-4">
                  <div className="w-40 shrink-0">
                    <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Columns</p>
                    <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto">
                      {availableCols.map(col => (
                        <DraggableChip key={col} col={col} type={colInfo.column_types[col]?.type ?? "str"} coerced={colInfo.column_types[col]?.coerced ?? false} />
                      ))}
                      {availableCols.length === 0 && <p className="text-slate-600 text-xs">All columns assigned</p>}
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col gap-3">
                    <DropZone id="x-zone" label="X Axis" hint="(1 column)">
                      {xColumn ? <SlotChip label={xColumn} onRemove={() => setXColumn(null)} /> : <span className="text-slate-600 text-xs self-center">drag a column here</span>}
                    </DropZone>
                    <DropZone id="y-zone" label="Y Axis" hint="(multiple ok)">
                      {yColumns.length > 0
                        ? yColumns.map(col => <SlotChip key={col} label={col} onRemove={() => setYColumns(prev => prev.filter(c => c !== col))} />)
                        : <span className="text-slate-600 text-xs self-center">drag columns here</span>}
                    </DropZone>
                  </div>
                </div>
              </DndContext>
            ) : (
              <p className="text-slate-500 text-sm text-center py-4">Loading columns…</p>
            )}

            {colInfo && colInfo.na_row_count > 0 && (
              <div className="bg-amber-900/20 border border-amber-800/40 rounded-lg px-4 py-2 text-amber-300 text-sm">
                ⚠ {colInfo.na_row_count} row{colInfo.na_row_count !== 1 ? "s" : ""} with empty / NA values detected — these will be excluded automatically.
              </div>
            )}

            {/* Labels */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-400 uppercase tracking-wide block mb-1">Title</label>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Auto from columns" className="w-full bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase tracking-wide block mb-1">X Label</label>
                <input value={xLabel} onChange={e => setXLabel(e.target.value)} className="w-full bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500" />
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase tracking-wide block mb-1">Y Label</label>
                <input value={yLabel} onChange={e => setYLabel(e.target.value)} className="w-full bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500" />
              </div>
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}
          </div>
        )}

        {/* Appearance tab */}
        {activeTab === "appearance" && (
          <div className="px-6 py-5 flex flex-col gap-6">

            {/* Size */}
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-3">Size</p>
              <div className="flex flex-col gap-3">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Aspect Ratio</label>
                  <select
                    value={styleConfig.aspect_ratio}
                    onChange={e => setStyleConfig(s => ({ ...s, aspect_ratio: e.target.value as StyleConfig["aspect_ratio"] }))}
                    className="bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500"
                  >
                    {ASPECT_RATIOS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Max X Value</label>
                    <input
                      type="number"
                      placeholder="Auto"
                      value={styleConfig.x_max ?? ""}
                      onChange={e => setStyleConfig(s => ({ ...s, x_max: e.target.value === "" ? null : Number(e.target.value) }))}
                      className="w-full bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 block mb-1">Max Y Value</label>
                    <input
                      type="number"
                      placeholder="Auto"
                      value={styleConfig.y_max ?? ""}
                      onChange={e => setStyleConfig(s => ({ ...s, y_max: e.target.value === "" ? null : Number(e.target.value) }))}
                      className="w-full bg-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none border border-slate-600 focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Colors */}
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-3">Colors</p>
              <div className="flex flex-col gap-3">
                {yColumns.map(col => (
                  <div key={col} className="flex items-center justify-between">
                    <label className="text-sm text-slate-300">{col}</label>
                    <input
                      type="color"
                      value={styleConfig.y_colors[col] ?? "#6366f1"}
                      onChange={e => setYColor(col, e.target.value)}
                      className="w-10 h-8 rounded cursor-pointer border border-slate-600 bg-transparent"
                    />
                  </div>
                ))}
                {yColumns.length === 0 && <p className="text-slate-600 text-xs">Assign Y columns on the Configure tab first</p>}
                <div className="border-t border-slate-700 pt-3 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-slate-300">Background color</label>
                    <input
                      type="color"
                      value={styleConfig.bg_color.startsWith("rgba") ? "#0f172a" : styleConfig.bg_color}
                      onChange={e => setStyleConfig(s => ({ ...s, bg_color: e.target.value }))}
                      className="w-10 h-8 rounded cursor-pointer border border-slate-600 bg-transparent"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-slate-300">Text color</label>
                    <input
                      type="color"
                      value={styleConfig.text_color}
                      onChange={e => setStyleConfig(s => ({ ...s, text_color: e.target.value }))}
                      className="w-10 h-8 rounded cursor-pointer border border-slate-600 bg-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Line of best fit — Scatter only */}
            {chartType === "Scatter" && (
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide mb-3">Trendline</p>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-300">Line of best fit</p>
                    <p className="text-xs text-slate-500">Draws an OLS regression line across the data</p>
                  </div>
                  <button
                    onClick={() => setStyleConfig(s => ({ ...s, show_trendline: !s.show_trendline }))}
                    className={`w-11 h-6 rounded-full transition-colors relative ${styleConfig.show_trendline ? "bg-indigo-600" : "bg-slate-600"}`}
                  >
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${styleConfig.show_trendline ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-700 flex justify-end">
          <button onClick={handleSave} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm rounded-lg transition-colors font-medium">
            {initial ? "Save Changes" : "Generate Graph"}
          </button>
        </div>
      </div>
    </div>
  );
}
