interface Props {
  folderName: string;
  onDeleteOnly: () => void;
  onDeleteContents: () => void;
  onCancel: () => void;
}

export function DeleteFolderModal({ folderName, onDeleteOnly, onDeleteContents, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-slate-800 border border-slate-600 rounded-xl p-6 w-80 shadow-2xl">
        <h3 className="text-slate-100 font-semibold mb-2">Delete "{folderName}"</h3>
        <p className="text-slate-400 text-sm mb-6">How would you like to delete this folder?</p>
        <div className="flex flex-col gap-2">
          <button
            onClick={onDeleteOnly}
            className="w-full py-2 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm transition-colors text-left"
          >
            Delete folder only
            <span className="block text-xs text-slate-400 mt-0.5">Conversations move to unfoldered</span>
          </button>
          <button
            onClick={onDeleteContents}
            className="w-full py-2 px-4 rounded-lg bg-red-900/40 hover:bg-red-900/60 text-red-300 text-sm transition-colors text-left border border-red-800/50"
          >
            Delete folder + all contents
            <span className="block text-xs text-red-400 mt-0.5">All conversations and graphs will be lost</span>
          </button>
          <button
            onClick={onCancel}
            className="w-full py-2 px-4 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
