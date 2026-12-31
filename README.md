<div align="center">
  <img src="web/assets/icons/mark.svg" width="76" height="76" alt="">
  <h1>Instarchive</h1>
  <p>
    <strong>An offline viewer for your Instagram exports.</strong><br>
    Search old chats, replay stories, and see what changed between downloads.
  </p>
  <p>
    <a href="#quick-start">Quick start</a> ·
    <a href="#import-your-data">Import your data</a> ·
    <a href="#snapshots">Snapshots</a> ·
    <a href="#privacy">Privacy</a> ·
    <a href="#tests">Tests</a>
  </p>
  <img src="docs/screenshots/insights.png" width="900" alt="Monthly message volume, busiest hours, and top conversations in Instarchive">
</div>

<details>
<summary>More screenshots from the demo</summary>

| Archive | Messages |
| --- | --- |
| ![Stories grouped by month](docs/screenshots/archive.png) | ![A search match in a conversation](docs/screenshots/messages.png) |
| **Connections** | **Activity** |
| ![Mutual follows and follow dates](docs/screenshots/connections.png) | ![Activity calendar and most liked creators](docs/screenshots/activity.png) |

</details>

## Quick start

You'll need **Python 3.11+** with SQLite FTS5. The demo creates two fictional Instagram exports in a temporary folder.

```sh
git clone https://github.com/idanfath/instarchive.git
cd instarchive
python3 demo.py
```

Open the URL printed in the terminal. Press Ctrl+C to stop the server.

## Import your data

1. Download your Instagram data in **JSON** format. Include media if you want to browse photos, stories, and videos.
2. Extract each export into its own folder under `content/`. If one export spans several ZIP files, extract them into the same folder.
3. Run `python3 run.py --rebuild` and open [Instarchive](http://127.0.0.1:8000).

Next time, run `python3 run.py`. Use `--rebuild` after adding or removing exports, or `--content /path/to/exports` to read them from another folder.

For video thumbnails, install FFmpeg. For HEIC previews, install ImageMagick with HEIC support.

## Snapshots

Each download is a snapshot of your account. If you have several, the **Snapshot** menu lets you switch between two views.

- **Combined** shows records from all your exports, removes duplicates, and looks for missing media in older downloads. Connections and audience reports use the latest snapshot.
- **A specific date** shows just that export. In Messages, you can still include earlier chats.

Instarchive remembers your choice. Open **Changes** to see which records appeared or went missing between exports.

## Privacy

Instarchive runs on `127.0.0.1` without an Instagram login. Other users on the same computer may be able to access the viewer while it's running.

Git ignores `content/`. The local index and thumbnails are unencrypted. Removing an export leaves its thumbnails in `content/.cache/`.

## Tests

Both suites use generated data. Only the browser tests need Node.js.

```sh
python3 -m unittest discover -s tests -v
npm ci
npx playwright install chromium
npm test
```

---

[Hanken Grotesk](web/assets/licenses/LICENSE-hanken-grotesk) · [Lucide icons](web/assets/licenses/LICENSE-lucide) · [World Atlas](web/assets/licenses/LICENSE-world-atlas) (Natural Earth)
