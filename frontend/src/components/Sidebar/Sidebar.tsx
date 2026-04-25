import { useState } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent } from "@dnd-kit/core";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useApp } from "../../store/AppContext";
import { ThreeDotMenu } from "./ThreeDotMenu";
import { RenameInput } from "./RenameInput";
import { DeleteFolderModal } from "./DeleteFolderModal";
import { MoveConversationModal } from "./MoveConversationModal";
import type { Conversation, Folder } from "../../types";

function ConversationItem({ conv }: { conv: Conversation }) {
  const { activeConversationId, setActiveConversationId, renameConversation, deleteConversation } = useApp();
  const [renaming, setRenaming] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const isActive = activeConversationId === conv.id;

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `conv-${conv.id}`,
    data: { conversationId: conv.id },
  });

  return (
    <>
      <div
        ref={setNodeRef}
        onClick={() => setActiveConversationId(conv.id)}
        className={`group flex items-center gap-2 pl-6 pr-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
          isActive ? "bg-indigo-900/60 text-indigo-300" : "text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
        } ${isDragging ? "opacity-40" : ""}`}
      >
        <span
          {...attributes}
          {...listeners}
          className="cursor-grab text-slate-600 hover:text-slate-400 select-none text-xs"
          onClick={e => e.stopPropagation()}
        >
          ⠿
        </span>
        {renaming ? (
          <RenameInput
            initial={conv.name}
            onConfirm={v => { renameConversation(conv.id, v); setRenaming(false); }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <span className="flex-1 text-sm truncate" onDoubleClick={e => { e.stopPropagation(); setRenaming(true); }}>{conv.name}</span>
        )}
        <span className="opacity-0 group-hover:opacity-100">
          <ThreeDotMenu items={[
            { label: "Rename", onClick: () => setRenaming(true) },
            { label: "Move to folder", onClick: () => setShowMove(true) },
            { label: "Delete", onClick: () => deleteConversation(conv.id), danger: true },
          ]} />
        </span>
      </div>
      {showMove && (
        <MoveConversationModal
          conversationId={conv.id}
          currentFolderId={conv.folder_id}
          onClose={() => setShowMove(false)}
        />
      )}
    </>
  );
}

function FolderItem({ folder, conversations }: { folder: Folder; conversations: Conversation[] }) {
  const { renameFolder, deleteFolder, createConversation } = useApp();
  const [open, setOpen] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);

  const { setNodeRef, isOver } = useDroppable({ id: `folder-${folder.id}`, data: { folderId: folder.id } });

  return (
    <>
      <div ref={setNodeRef} className={`rounded-lg transition-colors ${isOver ? "bg-indigo-900/20 ring-1 ring-indigo-500/50" : ""}`}>
        <div className="group flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/30 cursor-pointer" onClick={() => setOpen(o => !o)}>
          <span className="text-slate-400 text-xs w-3">{open ? "⌄" : "▶"}</span>
          <span className="text-slate-400 text-xs">📁</span>
          {renaming ? (
            <RenameInput
              initial={folder.name}
              onConfirm={v => { renameFolder(folder.id, v); setRenaming(false); }}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <span className="flex-1 text-sm text-slate-300 font-medium truncate" onDoubleClick={e => { e.stopPropagation(); setRenaming(true); }}>{folder.name}</span>
          )}
          <span className="opacity-0 group-hover:opacity-100">
            <ThreeDotMenu items={[
              { label: "Rename", onClick: () => setRenaming(true) },
              { label: "New conversation here", onClick: () => createConversation("New Conversation", folder.id) },
              { label: "Delete folder", onClick: () => setDeleteModal(true), danger: true },
            ]} />
          </span>
        </div>
        {open && (
          <div className="flex flex-col gap-0.5">
            {conversations.map(c => <ConversationItem key={c.id} conv={c} />)}
            {conversations.length === 0 && (
              <p className="pl-8 text-xs text-slate-600 py-1">No conversations</p>
            )}
          </div>
        )}
      </div>
      {deleteModal && (
        <DeleteFolderModal
          folderName={folder.name}
          onDeleteOnly={() => { deleteFolder(folder.id, false); setDeleteModal(false); }}
          onDeleteContents={() => { deleteFolder(folder.id, true); setDeleteModal(false); }}
          onCancel={() => setDeleteModal(false)}
        />
      )}
    </>
  );
}

export function Sidebar() {
  const { sidebarOpen, setSidebarOpen, folders, conversations, createFolder, createConversation, moveConversation } = useApp();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const convId = (active.data.current as { conversationId: number }).conversationId;
    const targetFolderId = over.id === "unfoldered"
      ? null
      : parseInt((over.id as string).replace("folder-", ""));
    moveConversation(convId, targetFolderId);
  }

  const unfoldered = conversations.filter(c => c.folder_id === null);
  const { setNodeRef: unfolderedRef, isOver: unfolderedOver } = useDroppable({ id: "unfoldered", data: { folderId: null } });

  if (!sidebarOpen) {
    return (
      <div className="w-10 bg-slate-900 border-r border-slate-700 flex flex-col items-center pt-4 shrink-0">
        <button
          onClick={() => setSidebarOpen(true)}
          className="text-slate-400 hover:text-slate-200 transition-colors text-lg"
        >
          ☰
        </button>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="w-64 bg-slate-900 border-r border-slate-700 flex flex-col shrink-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-700">
          <span className="text-indigo-400 font-semibold text-sm">📊 GraphApp</span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-slate-400 hover:text-slate-200 transition-colors text-sm"
          >
            ☰
          </button>
        </div>

        {/* Tree */}
        <div className="flex-1 overflow-y-auto px-2 py-3 flex flex-col gap-1">
          {folders.map(f => (
            <FolderItem
              key={f.id}
              folder={f}
              conversations={conversations.filter(c => c.folder_id === f.id)}
            />
          ))}

          {/* Unfoldered conversations */}
          <div
            ref={unfolderedRef}
            className={`flex flex-col gap-0.5 min-h-4 rounded-lg transition-colors ${unfolderedOver ? "bg-indigo-900/20 ring-1 ring-indigo-500/50" : ""}`}
          >
            {unfoldered.map(c => <ConversationItem key={c.id} conv={c} />)}
          </div>
        </div>

        {/* Bottom buttons */}
        <div className="px-3 pb-4 flex flex-col gap-2 border-t border-slate-700 pt-3">
          <button
            onClick={() => createFolder("New Folder")}
            className="w-full py-2 text-sm text-indigo-400 border border-dashed border-indigo-700 rounded-lg hover:bg-indigo-900/20 transition-colors"
          >
            + New Folder
          </button>
          <button
            onClick={() => createConversation("New Conversation")}
            className="w-full py-2 text-sm text-slate-400 border border-dashed border-slate-600 rounded-lg hover:bg-slate-700/30 transition-colors"
          >
            + New Conversation
          </button>
        </div>
      </div>
    </DndContext>
  );
}
