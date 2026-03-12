# Instagram Archive Viewer 📸

A powerful, private, and beautiful web application to explore and visualize your Instagram data exports. No uploading required—everything stays on your local machine.


## Note

Every relative path in this README assumes you are running commands from the root directory of the project:

```text
.
└── [root directory]
    ├── [project_directory]
    └── profiles/
```

for example, when you run `./run-npx.sh` will look like:

```text
.
└── [root directory]
    ├── [project_directory]
    ├── profiles/
    └── run-npx.sh (here)
```

NOT like this:

```text
.
└── [root directory]
    ├── [project_directory]
    │   └── run-npx.sh (this would be './project_directory/run-npx.sh')
    └── profiles/

```

## ✨ Features

- **Multi-Profile Support:** Switch between different archive exports seamlessly.
- **Unified Messages:** Deep search through your entire chat history, including group chats and shared media.
- **Rich Media Gallery:** View your posts, archived posts, and stories in a native-like interface.
- **Stories & Highlights:** Replay your archived stories with a built-in progress-bar viewer.
- **Advanced Insights:** Visualize account demographics, reach, and interaction trends.
- **Portable:** Zero-setup required for viewing built archives.

## 🚀 Quick Start

### 1. Prepare your Data

1. Download your data from Instagram (**Settings > Accounts Center > Your information and permissions > Download your information**).
2. Choose **JSON** format.
3. Once downloaded, **unzip** the archive.

### 2. Add to Viewer

Move your unzipped folder into the `../profiles/` (yes, outside the project directory). You can add multiple folders for different accounts or different backup dates.

### 3. Run the App

Choose one of the two ways to start the viewer:

- **Option A (Requires Node.js):** Double-click `run-npx.sh` (Linux/Mac) or run `./run-npx.sh` in your terminal.
- **Option B (Requires Python):** Double-click `run-python.sh` (Linux/Mac) or run `./run-python.sh` in your terminal.

The app will automatically open in your default browser.

---

## 📂 Project Structure

```text
.
├── dist/               # Built application files
├── profiles/           # [Put your unzipped archives here]
│   ├── username_1/
│   ├── profiles.json   # Auto-generated index
│   ├── generate-profiles.js
│   └── update-profiles.sh
├── run-npx.sh          # Start script (Node.js)
├── run-python.sh       # Start script (Python)
├── stop.sh             # Stop background servers
└── index.html          # Entry point redirector
```

---

## 🛠️ Development

If you want to modify the app or build it from source:

1. Enter the `app/` directory: `cd app`
2. Install dependencies: `npm install`
3. Start dev server: `npm run dev`
4. Build for release: `npm run release` (This builds and prepares the root directory files)

### Automated Profile Discovery

The app uses a custom script (`profiles/generate-profiles.js`) that automatically scans the `.profiles/` folder. It intelligently:

- Detects the account username from internal JSON files.
- Extracts archival dates from folder names (matching `instagram-[username]-YYYY-MM-DD-`).
- Groups multiple archives of the same account into a single menu.

---

## 🔒 Privacy

This app is strictly **client-side**. Your Instagram data is never uploaded to any server. It is read directly from your local `profiles/` folder by your web browser.

---

## 🛑 Stopping the Server & Refreshing

If you started the app and want to close the background server, run:
`./stop.sh`

If you added new data and want to refresh the list without restarting:

1. Run `./profiles/update-profiles.sh`
2. Refresh your browser.
