<div align="center">
  <img src="web/mark.svg" width="76" height="76" alt="">
  <h1>Instarchive</h1>
  <p><strong>Explore your Instagram history on your own computer.</strong></p>
  <p>Find an old conversation, replay a story, or see what changed between two exports.</p>
  <p>
    <img alt="Python 3.11 or later" src="https://img.shields.io/badge/Python-3.11%2B-6741c9?style=flat-square">
    <img alt="SQLite with FTS5" src="https://img.shields.io/badge/SQLite-FTS5-c82572?style=flat-square">
    <img alt="Works offline" src="https://img.shields.io/badge/Works-offline-b84910?style=flat-square">
  </p>
  <p>
    <a href="#quick-start">Quick start</a> ·
    <a href="#import-your-data">Import your data</a> ·
    <a href="#gallery">Gallery</a> ·
    <a href="#privacy">Privacy</a> ·
    <a href="#development">Development</a>
  </p>
</div>

![Insights showing monthly message volume, active hours and top conversations](docs/screenshots/insights.png)

Instarchive reads Instagram JSON exports and builds a searchable local archive. You can keep multiple accounts and snapshots together. The viewer runs without an Instagram login, a cloud service or a frontend build.

## Quick start

Use **Python 3.11+** with SQLite FTS5. Try two fictional snapshots before adding any personal data.

```sh
git clone https://github.com/idanfath/instarchive.git
cd instarchive
python3 demo.py
```

Open the local address printed in your terminal. The demo uses a temporary directory and leaves your exports untouched. Press **Ctrl+C** to stop it.

For video thumbnails, install FFmpeg. For HEIC previews, install ImageMagick with HEIC support. Audio and video playback depend on your browser's codecs.

## Import your data

1. Request an export of your Instagram information in **JSON** format. Include media if you want to browse photos, stories and videos. For comparisons, choose consistent categories and date ranges.
2. Extract each export into a separate folder under `content/`. If one export comes in several ZIP files, merge their folder trees into the same snapshot.
3. Run the command below and open [Instarchive on localhost](http://127.0.0.1:8000).

```sh
python3 run.py --rebuild
```

```text
content/
├── instagram-maya-2026-01-14-example/
│   ├── personal_information/personal_information/personal_information.json
│   ├── connections/
│   ├── media/
│   └── your_instagram_activity/
└── instagram-maya-2026-02-14-example/
    └── …
```

On later visits, run `python3 run.py`. Stop the viewer and rebuild after adding or removing snapshots. Choose an account in the sidebar and either **Combined** or an individual snapshot date at the top of the page.

When an account has multiple snapshots, Instarchive opens in **Combined** view by default: messages, archive media (stories, posts, reels, archived and recently deleted), likes, saved items, comments, security events, ads/watch history, Threads activity and profile changes are deduplicated across exports so items removed before a newer export still appear (marked with the older export date). If a media file is missing from a newer export but exists in an older one, the viewer serves the older file automatically without modifying your folders on disk. Point-in-time sections (**Connections**, **Insights** audience reports, **Threads** followers/following, and current profile details) always reflect the latest snapshot in Combined view; use **Changes** or switch the top picker to a specific date to inspect or compare individual snapshots. Accounts with a single snapshot work unchanged.

<details>
<summary><strong>Snapshot dates, account names and server options</strong></summary>

Keep the original export folder names when possible. Instarchive checks the folder name for a date, then request history, then the profile file's modification date. **Profile** shows which source it used. Accounts are grouped by exported username, so a rename can split one account across two entries.

| Option | Purpose |
| --- | --- |
| `--content /path/to/exports` | Read snapshots from another parent directory |
| `--port 8080` | Serve the viewer on a different port |
| `--index-only` | Rebuild the index without starting the server |
| `--rebuild` | Refresh the index before opening the viewer |

</details>

## Gallery

All screenshots use fictional accounts and generated media. Click any image for a closer look.

| Archive · Dark mode | Messages · Light mode |
| --- | --- |
| [![Story thumbnails grouped by year](docs/screenshots/archive.png)](docs/screenshots/archive.png) | [![A highlighted search match inside a conversation](docs/screenshots/messages.png)](docs/screenshots/messages.png) |
| Browse by month, pick a calendar day or revisit **On this day** across years. | Search the inbox, jump to a match and scroll in either direction to load more messages. |
| **Connections · Light mode** | **Your activity · Dark mode** |
| [![Mutual connections and follow dates](docs/screenshots/connections.png)](docs/screenshots/connections.png) | [![Activity calendar and most liked creators](docs/screenshots/activity.png)](docs/screenshots/activity.png) |
| Explore mutuals and one-way follows. Select a year to inspect follow dates. | Filter by day or creator and revisit saved collections. |

### Find a moment

- **Search** accepts word prefixes, quoted phrases and emoji. Narrow results by date, section, media or links. Open a message result to see the surrounding conversation.
- **Messages** combines conversations across snapshots in Combined view (even when a contact changed their username and folder name), or lets you toggle earlier snapshots while inspecting a single date. Open conversation details to browse shared files and links or jump to the first message on or after a date.
- **Archive** plays stories automatically unless reduced motion is enabled. Pause playback, inspect media details or download the original file.

| Shortcut | Action |
| --- | --- |
| <kbd>Enter</kbd> / <kbd>Shift</kbd> + <kbd>Enter</kbd> | Next / previous match in a conversation |
| <kbd>←</kbd> / <kbd>→</kbd> | Previous / next loaded media item |
| <kbd>Esc</kbd> | Close the media viewer or conversation search |

### Explore your history

- **Insights** charts monthly totals and active hours in local time. Messages include both sides of each conversation. Audience and reach appear when Instagram includes those reports.
- **Changes** compares shared categories across snapshots. Select an added or missing count to inspect the records.
- **Profile** groups edits to usernames, bios and other profile fields. **Security** groups logins by platform and maps the last known location offline when coordinates are available. That location is separate from individual logins.
- **Ads & topics** ranks advertisers by recorded views and includes watch history and off-Meta activity. **Threads** groups posts, replies, likes, saved threads and viewing history when present.

> [!NOTE]
> A missing record alone cannot confirm a deletion or unfollow. Export settings and username changes affect comparisons. Connections match by username. Messages match by numeric thread ID, timestamp and sender, retaining occurrence counts for identical timestamps. Likes, saves and reposts match by timestamp and post URL across export format changes.

## Privacy

Instarchive binds to `127.0.0.1`. The viewer does not contact Instagram or fetch missing media. Opening an external link takes you outside the viewer.

> [!IMPORTANT]
> Other users or programs on the same computer may be able to access the running server. Stop it after use on shared machines. The index and thumbnail cache contain unencrypted private data. Browser history can contain search terms.

Git ignores `content/`, including exports, `archive.sqlite` and `.cache/`. Keep separate backups of your original exports. You can regenerate the index and thumbnails. Removing an export leaves cached thumbnails behind. Stop the server before deleting the cache.

## Development

The Python importer indexes snapshots in SQLite and uses FTS5 for text search. A loopback HTTP server returns paginated records and local media. The browser uses plain HTML, CSS and JavaScript modules. A failed import leaves the previous index intact.

Node.js is only needed for the Playwright browser tests. Both test suites use generated data in temporary directories.

```sh
python3 -m unittest discover -s tests -v
npm ci
npx playwright install chromium
npm test
```

Set `CHROME_PATH` to an installed Chrome executable to skip the Chromium download.

---

Icons from [Lucide](https://lucide.dev) · [License](web/LICENSE-lucide)<br>
Offline map based on Natural Earth land outlines from [world-atlas](https://github.com/topojson/world-atlas) · [License](web/LICENSE-world-atlas)
