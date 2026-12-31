# Instarchive

Browse your Instagram JSON exports offline. Search old chats, replay stories, and compare exports from the same account. Everything runs locally with Python, SQLite, and plain JavaScript.

![Message activity and top conversations in Instarchive](docs/screenshots/insights.png)

<details>
<summary>More screenshots (demo data)</summary>

| Archive | Messages |
| --- | --- |
| ![Stories by month](docs/screenshots/archive.png) | ![Search within a chat](docs/screenshots/messages.png) |
| **Connections** | **Activity** |
| ![Mutual follows](docs/screenshots/connections.png) | ![Activity by day](docs/screenshots/activity.png) |

</details>

## Quick start

Requires Python 3.11+ with SQLite FTS5. Try the demo with two fictional exports in a temporary folder.

```sh
git clone https://github.com/idanfath/instarchive.git
cd instarchive
python3 demo.py
```

Open the URL printed in the terminal. Press Ctrl+C to stop the server.

## Use your own data

1. Download your Instagram data in **JSON** format. Include media for photos, stories, and videos.
2. Extract each export into its own folder under `content/`. If Instagram splits one export across several ZIPs, extract them into the same folder.
3. Run `python3 run.py --rebuild` and open [localhost:8000](http://127.0.0.1:8000).

Use `python3 run.py` next time. Rebuild after adding or removing exports. To keep exports elsewhere, pass `--content /path/to/exports`.

With multiple exports for one account, choose **Combined** in the snapshot menu or pick a date. The viewer remembers your choice. Combined removes duplicates and looks for missing media in older exports. Connections and audience reports use the latest snapshot.

Optional tools include FFmpeg for video thumbnails and ImageMagick with HEIC support for HEIC previews.

> **Privacy** — The server listens on `127.0.0.1`. Other users on the same machine may be able to access it while it runs. Git ignores `content/`, but the index and cached thumbnails are unencrypted. Removing an export leaves its thumbnails in `content/.cache/`.

## Tests

Both suites use generated data. Only the browser tests need Node.js.

```sh
python3 -m unittest discover -s tests -v
npm ci
npx playwright install chromium
npm test
```

## Credits

[Hanken Grotesk](web/assets/licenses/LICENSE-hanken-grotesk) · [Lucide icons](web/assets/licenses/LICENSE-lucide) · [World Atlas](web/assets/licenses/LICENSE-world-atlas) (Natural Earth)
