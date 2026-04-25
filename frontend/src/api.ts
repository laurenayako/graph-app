const BASE = "/api";

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Request failed");
  }
  return res.json();
}

// Files
export const listFiles = () => req<import("./types").UploadedFile[]>("/files");
export const uploadFile = (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return req<{ id: number; filename: string; columns: string[]; column_types: Record<string, { type: string; coerced: boolean }>; na_row_count: number; total_rows: number }>("/files/upload", { method: "POST", body: fd });
};
export const getFileColumns = (fileId: number) =>
  req<import("./types").ColumnInfo>(`/files/${fileId}/columns`);

// Folders
export const listFolders = () => req<import("./types").Folder[]>("/folders");
export const createFolder = (name: string) =>
  req<import("./types").Folder>("/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
export const renameFolder = (id: number, name: string) =>
  req<import("./types").Folder>(`/folders/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
export const deleteFolder = (id: number, deleteContents: boolean) =>
  req<{ ok: boolean }>(`/folders/${id}?delete_contents=${deleteContents}`, { method: "DELETE" });

// Conversations
export const listConversations = () => req<import("./types").Conversation[]>("/conversations");
export const createConversation = (name: string, folderId?: number) =>
  req<import("./types").Conversation>("/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, folder_id: folderId ?? null }) });
export const updateConversation = (id: number, patch: { name?: string; folder_id?: number | null }) =>
  req<import("./types").Conversation>(`/conversations/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
export const deleteConversation = (id: number) =>
  req<{ ok: boolean }>(`/conversations/${id}`, { method: "DELETE" });

// Graphs
export const listGraphs = (conversationId: number) =>
  req<import("./types").Graph[]>(`/graphs?conversation_id=${conversationId}`);
export const createGraph = (data: Omit<import("./types").Graph, "id" | "created_at" | "updated_at">) =>
  req<import("./types").Graph>("/graphs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
export const updateGraph = (id: number, patch: Partial<import("./types").Graph>) =>
  req<import("./types").Graph>(`/graphs/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
export const deleteGraph = (id: number) =>
  req<{ ok: boolean }>(`/graphs/${id}`, { method: "DELETE" });
export const getGraphData = (id: number, removeOutliers: boolean) =>
  req<import("./types").GraphData>(`/graphs/${id}/data?remove_outliers=${removeOutliers}`);
