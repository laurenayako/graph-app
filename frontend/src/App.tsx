import { AppProvider, useApp } from "./store/AppContext";
import { Sidebar } from "./components/Sidebar/Sidebar";
import { ConversationCanvas } from "./components/Conversation/ConversationCanvas";

function Main() {
  const { activeConversationId } = useApp();

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0">
        {activeConversationId ? (
          <ConversationCanvas key={activeConversationId} conversationId={activeConversationId} />
        ) : (
          <EmptyState />
        )}
      </main>
    </div>
  );
}

function EmptyState() {
  const { createConversation } = useApp();
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 h-full">
      <div className="text-5xl">📊</div>
      <h2 className="text-slate-200 text-xl font-semibold">Welcome to GraphApp</h2>
      <p className="text-slate-400 text-sm max-w-xs">
        Select a conversation from the sidebar, or create a new one to start building graphs.
      </p>
      <button
        onClick={() => createConversation("New Conversation")}
        className="mt-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors"
      >
        + New Conversation
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Main />
    </AppProvider>
  );
}
