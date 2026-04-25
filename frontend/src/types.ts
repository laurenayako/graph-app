export interface Folder {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: number;
  name: string;
  folder_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface StyleConfig {
  y_colors: Record<string, string>;
  bg_color: string;
  text_color: string;
  aspect_ratio: "16:9" | "4:3" | "1:1" | "2:1";
  x_max: number | null;
  y_max: number | null;
  show_trendline: boolean;
}

export const DEFAULT_STYLE: StyleConfig = {
  y_colors: {},
  bg_color: "#0f172a",
  text_color: "#94a3b8",
  aspect_ratio: "16:9",
  x_max: null,
  y_max: null,
  show_trendline: false,
};

export interface Graph {
  id: number;
  conversation_id: number;
  file_id: number;
  chart_type: string;
  x_column: string;
  y_columns: string[];
  title: string;
  x_label: string;
  y_label: string;
  column_config: Record<string, { type: string; coerced: boolean }>;
  style_config: StyleConfig;
  created_at: string;
  updated_at: string;
}

export interface UploadedFile {
  id: number;
  filename: string;
  uploaded_at: string;
}

export interface ColumnInfo {
  columns: string[];
  column_types: Record<string, { type: string; coerced: boolean }>;
  na_row_count: number;
  total_rows: number;
}

export interface GraphData {
  x: (string | number)[];
  y: Record<string, number[]>;
  y_min?: number;
  y_max?: number;
}
