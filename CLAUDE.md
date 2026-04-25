# GraphApp

A local web app for creating interactive graphs from Excel files. Runs entirely on the user's machine — no auth, no cloud. Each person's data stays private on their own machine.

## Tech Stack
- **Frontend:** React + TypeScript + Tailwind CSS + dnd-kit + Plotly.js (Vite)
- **Backend:** Python + FastAPI + SQLAlchemy
- **Database:** SQLite (`graphapp.db` at project root)
- **File storage:** `backend/uploads/` (local .xlsx files)
- **Dev:** Vite dev server (frontend) + Uvicorn (backend)

## Running Locally
```bash
# Backend
cd backend
python -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
uvicorn main:app --port 8000

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```
Frontend runs at http://localhost:5173, backend at http://localhost:8000.

## Project Structure
```
GraphProject/
├── backend/
│   ├── main.py           # FastAPI app entry point
│   ├── models.py         # SQLAlchemy ORM models
│   ├── database.py       # SQLite connection + session
│   ├── routers/
│   │   ├── files.py      # Upload + parse .xlsx files
│   │   ├── folders.py    # Folder CRUD
│   │   ├── conversations.py  # Conversation CRUD + move
│   │   └── graphs.py     # Graph CRUD + data endpoint
│   └── uploads/          # Stored .xlsx files (gitignored)
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Sidebar/      # Collapsible nav tree
│   │   │   ├── Conversation/ # Canvas with graph grid
│   │   │   ├── Graph/        # Individual graph card
│   │   │   └── Modals/       # File picker + configure modals
│   │   ├── hooks/            # API + state hooks
│   │   ├── store/            # Global state (React Context)
│   │   └── App.tsx
│   └── vite.config.ts
├── requirements.txt
├── CLAUDE.md
└── .gitignore
```

## Data Models
```
Folder          id, name, created_at, updated_at
Conversation    id, folder_id (nullable), name, created_at, updated_at
Graph           id, conversation_id, file_id, chart_type, x_column,
                y_columns (JSON list), title, x_label, y_label, column_config (JSON)
UploadedFile    id, filename, local_path, uploaded_at
```

## Key Features

### Sidebar
- Collapsible: ☰ only when collapsed, full tree when expanded
- Folders contain Conversations; Conversations contain Graphs
- Drag conversations between folders (dnd-kit)
- Hover → three-dots menu:
  - Folder: Rename | Delete Folder Only | Delete Folder + Contents
  - Conversation: Rename | Move | Delete
- Bottom buttons: + New Folder, + New Conversation

### Add Graph (Two-Step Modal)
1. **File Picker** — select existing upload or upload new .xlsx
2. **Configure** — chart type selector, column drag-and-drop to X/Y zones, labels
   - Chart types: Line, Scatter, Bar, Histogram, Pie
   - Incompatible types greyed out with tooltip reason
   - Column types inferred: float, int, str, →int (coerced from string like "5")
   - NA rows auto-detected and excluded (count shown in warning banner)

### Data Processing (Backend)
- **Type coercion:** string columns that look numeric are converted to int/float
- **NA handling:** rows with NaN/empty/"N/A"/"null"/"none" excluded from all chart data
- **Outlier removal (1.5 × IQR):** optional per-conversation toggle; filters Y values outside [Q1 − 1.5×IQR, Q3 + 1.5×IQR]
- **Standardize:** frontend computes global Y min/max across all graphs in conversation, forces same Plotly yaxis.range on all charts

### Graph Cards
- 2-column grid layout per conversation
- Hover reveals: Download (PNG, top-right corner), Edit, Delete
- Edit re-opens Step 2 modal pre-filled with current config

### Export
- Per-graph: hover → download PNG (Plotly.downloadImage)
- Full conversation: "Download Page" button → prompt: combined image (html2canvas) or individual PNGs
