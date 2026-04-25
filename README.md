# GraphApp

GraphApp lets you upload Excel files and turn them into interactive charts — no coding required to use it. This guide will walk you through getting it running on your computer, even if you've never done anything like this before.

---

## What You'll Need First

You need to install two free programs before you can run GraphApp. You only do this once.

### 1. Install Python
Python is the language the app's backend is written in.

1. Go to [https://www.python.org/downloads](https://www.python.org/downloads)
2. Click the big yellow **Download Python** button
3. Open the downloaded file and follow the installer — keep all the default options
4. **Important (Windows only):** On the first screen of the installer, check the box that says **"Add Python to PATH"** before clicking Install

To check it worked, open Terminal (Mac) or Command Prompt (Windows) and type:
```
python3 --version
```
You should see something like `Python 3.x.x`. If you see that, you're good!

### 2. Install Node.js
Node.js runs the app's frontend (the visual part you see in the browser).

1. Go to [https://nodejs.org](https://nodejs.org)
2. Click the **LTS** version button (the one that says "Recommended for most users")
3. Open the downloaded file and follow the installer — keep all the default options

To check it worked, type this in Terminal / Command Prompt:
```
node --version
```
You should see something like `v20.x.x`.

---

## How to Open the Terminal

The Terminal is a text window where you type commands. Don't worry — you'll just be copying and pasting the commands below.

**On Mac:**
- Press `Cmd + Space`, type **Terminal**, press Enter

**On Windows:**
- Press the Windows key, type **Command Prompt**, press Enter

---

## Setting Up GraphApp (One-Time Only)

You only need to do these steps once, the very first time.

### Step 1 — Set up the backend

In your Terminal, copy and paste each line one at a time, pressing Enter after each one:

```
cd ~/Desktop/GraphProject/backend
python3 -m venv venv
```

**On Mac:**
```
source venv/bin/activate
```

**On Windows:**
```
venv\Scripts\activate
```

Then install the required packages:
```
pip install -r requirements.txt
```

You'll see a bunch of text scroll by — that's normal. Wait for it to finish.

### Step 2 — Set up the frontend

Open a **second Terminal window** (you need two running at the same time). In the new window, type:

```
cd ~/Desktop/GraphProject/frontend
npm install
```

Again, wait for it to finish. You'll see some text scroll by.

---

## Running the App

### The Easy Way — Double-Click Launcher (Mac)

Inside the `GraphProject` folder, double-click the file called **"Start GraphApp.command"**.

A Terminal window will open, both servers will start, and your browser will open automatically. That's it!

When you're done, click that Terminal window and press **Enter** to shut everything down.

> **First time only:** Mac may block the file for security reasons. If that happens, right-click it → **Open** → click **Open** in the popup. After that, double-clicking works normally forever.

---

### The Manual Way (if the launcher doesn't work)

Every time you want to use GraphApp, you need to start two things. Keep both Terminal windows open while you use the app.

### Terminal Window 1 — Start the backend

```
cd ~/Desktop/GraphProject/backend
```

**On Mac:**
```
source venv/bin/activate
```
**On Windows:**
```
venv\Scripts\activate
```

Then:
```
uvicorn main:app --port 8000
```

You should see: `Uvicorn running on http://127.0.0.1:8000` — leave this window open.

### Terminal Window 2 — Start the frontend

```
cd ~/Desktop/GraphProject/frontend
npm run dev
```

You should see something like `Local: http://localhost:5173` — leave this window open too.

### Open the app in your browser

Open any web browser (Chrome, Safari, Firefox) and go to:

**[http://localhost:5173](http://localhost:5173)**

That's it — GraphApp is running!

---

## How to Use the App

### Creating a folder
Click **+ New Folder** at the bottom of the left sidebar to organize your work.

### Creating a conversation
Click **+ New Conversation** to create a new page where you can add graphs. You can drag conversations into folders.

### Adding a graph
1. Click **+ Add Graph** inside a conversation
2. **Step 1:** Choose an Excel file you've already uploaded, or click **"+ Upload New File"** to add one from your computer
3. **Step 2:** 
   - Choose a chart type (Line, Scatter, Bar, etc.)
   - Drag column names from the left into the **X Axis** and **Y Axis** boxes
   - Give your graph a title and axis labels if you'd like
   - Click **Generate Graph**

### Editing or deleting a graph
Hover your mouse over any graph to see three buttons appear in the top-right corner:
- **↓** — download that graph as an image
- **✎** — edit the graph settings
- **✕** — delete the graph

### Outliers and Standardize toggles
These appear at the top of each conversation:
- **Outliers** — when turned on, automatically removes extreme data points that are likely errors (uses the 1.5×IQR method)
- **Standardize** — when turned on, forces all graphs in this conversation to use the same Y-axis scale, making them easier to compare

### Downloading graphs
- **Single graph:** Hover over it and click the **↓** button
- **All graphs:** Click **↓ Download Page** at the top of the conversation, then choose:
  - **One combined image** — all graphs in a single PNG file
  - **Individual images** — one PNG file per graph

---

## Stopping the App

When you're done, go to each Terminal window and press **Ctrl + C** to stop it.

---

## Troubleshooting

**The page is blank or won't load**
Make sure both Terminal windows are still running. If you accidentally closed one, follow the "Running the App" steps again.

**"command not found: python3"**
Python wasn't installed correctly. Go back to the Python installation step and make sure you checked "Add Python to PATH" (Windows) or try `python` instead of `python3`.

**"Port already in use" error**
The app is already running in another Terminal window, or it didn't shut down properly last time. On Mac, run:
```
lsof -ti:8000 | xargs kill -9
lsof -ti:5173 | xargs kill -9
```
Then start the app again.

**Something else went wrong**
Close all Terminal windows, open fresh ones, and follow the "Running the App" steps from the beginning.
