import { useApp } from "../../store/AppContext";

interface Props {
  conversationId: number;
  currentFolderId: number | null;
  onClose: () => void;
}

export function MoveConversationModal({ conversationId, currentFolderId, onClose }: Props) {
  const { folders, moveConversation } = useApp();

  async function move(folderId: number | null) {
    await moveConversation(conversationId, folderId);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-600 rounded-xl p-6 w-72 shadow-2xl">
        <h3 className="text-slate-100 font-semibold mb-4">Move to folder</h3>
        <div className="flex flex-col gap-1 max-h-60 overflow-y-auto">
          <button
            onClick={() => move(null)}
            disabled={currentFolderId === null}
            className={`text-left px-4 py-2 rounded-lg text-sm transition-colors ${
              currentFolderId === null
                ? "text-slate-500 cursor-not-allowed"
                : "text-slate-200 hover:bg-slate-700"
            }`}
          >
            No folder (unfoldered)
          </button>
          {folders.map(f => (
            <button
              key={f.id}
              onClick={() => move(f.id)}
              disabled={currentFolderId === f.id}
              className={`text-left px-4 py-2 rounded-lg text-sm transition-colors ${
                currentFolderId === f.id
                  ? "text-slate-500 cursor-not-allowed"
                  : "text-slate-200 hover:bg-slate-700"
              }`}
            >
              📁 {f.name}
            </button>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-4 w-full py-2 text-slate-400 hover:text-slate-200 text-sm transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
