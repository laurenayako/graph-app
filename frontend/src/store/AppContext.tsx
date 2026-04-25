import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import * as api from "../api";
import type { Folder, Conversation } from "../types";

interface AppState {
  folders: Folder[];
  conversations: Conversation[];
  activeConversationId: number | null;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  setActiveConversationId: (id: number | null) => void;
  refresh: () => Promise<void>;
  createFolder: (name: string) => Promise<void>;
  renameFolder: (id: number, name: string) => Promise<void>;
  deleteFolder: (id: number, deleteContents: boolean) => Promise<void>;
  createConversation: (name: string, folderId?: number) => Promise<void>;
  renameConversation: (id: number, name: string) => Promise<void>;
  moveConversation: (id: number, folderId: number | null) => Promise<void>;
  deleteConversation: (id: number) => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const refresh = useCallback(async () => {
    const [f, c] = await Promise.all([api.listFolders(), api.listConversations()]);
    setFolders(f);
    setConversations(c);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const createFolder = async (name: string) => { await api.createFolder(name); await refresh(); };
  const renameFolder = async (id: number, name: string) => { await api.renameFolder(id, name); await refresh(); };
  const deleteFolder = async (id: number, deleteContents: boolean) => {
    await api.deleteFolder(id, deleteContents);
    if (activeConversationId) {
      const conv = conversations.find(c => c.id === activeConversationId);
      if (conv?.folder_id === id && deleteContents) setActiveConversationId(null);
    }
    await refresh();
  };
  const createConversation = async (name: string, folderId?: number) => {
    const conv = await api.createConversation(name, folderId);
    await refresh();
    setActiveConversationId(conv.id);
  };
  const renameConversation = async (id: number, name: string) => { await api.updateConversation(id, { name }); await refresh(); };
  const moveConversation = async (id: number, folderId: number | null) => { await api.updateConversation(id, { folder_id: folderId }); await refresh(); };
  const deleteConversation = async (id: number) => {
    await api.deleteConversation(id);
    if (activeConversationId === id) setActiveConversationId(null);
    await refresh();
  };

  return (
    <AppContext.Provider value={{
      folders, conversations, activeConversationId, sidebarOpen,
      setSidebarOpen, setActiveConversationId, refresh,
      createFolder, renameFolder, deleteFolder,
      createConversation, renameConversation, moveConversation, deleteConversation,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
