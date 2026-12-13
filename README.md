# Instagram Archive

Browse extracted Instagram JSON exports on your own computer. The viewer uses Python, SQLite with FTS5, and local HTML, CSS and JavaScript. No Instagram login or frontend build is required.

## Run

Use Python 3.11 or newer. Install FFmpeg for video thumbnails and ImageMagick with HEIC support for HEIC previews. Your browser handles video and audio playback.

```sh
python3 run.py
```

Open [the viewer](http://127.0.0.1:8000). Stop it with Ctrl+C. Use `--port 8080` to choose another port. To try two fictional snapshots without accessing your exports, run `python3 demo.py` and open the address it prints.

## Add an export

1. Request JSON from Instagram. Choose the same categories and date range for each export when possible. Download the media too.
2. Stop the viewer. Extract each snapshot into its own directory under `content/`. If Instagram split a single export into parts, combine their directory trees inside that snapshot. Keep previous snapshots separate.
3. Run `python3 run.py --rebuild`. Select the account in the sidebar and the new date at the top. **Changes** can now compare it to an earlier export.

```text
content/
  instagram-maya-2026-01-14-example/
    personal_information/personal_information/personal_information.json
    connections/
    media/
    your_instagram_activity/
  instagram-maya-2026-02-14-example/
    ...
```

Keep the original folder name when possible. A date in the folder name takes priority over request history, then the profile file's modification date. Profile shows the date source. Accounts are grouped by the exported username. Renamed accounts appear separately.

The first launch creates an index. Later launches reuse it. Run `python3 run.py --index-only` to rebuild without starting a server. A failed import leaves the previous index intact. Use `--content /path/to/exports` to point at a different parent directory.

## Browse

- Browse the grid, pick a date on the calendar, or use On this day to revisit earlier years. Stories advance automatically unless reduced motion is enabled. Use the playback button to pause or resume and the info button to inspect media details. Open a photo or video, use the arrow keys to navigate the loaded media, and press Escape to close. The download button returns the original.
- Search supports word prefixes, quoted phrases and emoji within the selected snapshot. Filter by section, date range, media or links. Results are grouped by section on each page. A message result opens its conversation at the matching message. Messages can also include earlier snapshots of the same account.
- Connections separates mutuals and one-way follows when both lists are available. Click a year bar to see the connections in the snapshot with those follow dates. This chart cannot reconstruct people who left before the export.
- Your activity shows a yearly recap, daily calendar, and creators ranked by liked posts. Pick a year, month, day or creator to narrow the timeline. Saved collections use the collection headers and item order supplied by Instagram.
- Messages loads older and newer batches as you scroll. Search the inbox for a chat or message. Inside a conversation, use Enter and Shift+Enter to move between matches. Open the info button to see participants, shared media and links. Jump to date locates the first message on or after the chosen day in local time.
- Profile shows edits by field. Security groups logins by the exported user agent and shows the last known location on an offline map when coordinates are available. That location is separate from the login records.
- Ads & topics ranks named advertisers by ad views. Open a ranking to see its records. Threads separates posts and replies, likes, saved threads and viewing history when present.
- Changes shows starting counts with one snapshot, then compares shared categories across exports. Click an added or missing count to inspect the records. Missing data can result from changed export settings, changed usernames, or unavailable content. An absent record alone cannot confirm deletion or an unfollow.
- Connections match by username. Messages match by thread directory, time, sender, text, links and attachment names. Repeated identical entries retain their occurrence counts. Changes to exported text, links or filenames may produce separate versions. A private export can contain empty message records or external references without local files.
- Insights charts dated records by month and local time. Choose a metric and year, then hover, tap, or use the arrow keys on the timeline to read monthly totals. Message counts include both sides of a conversation. Audience & reach appears when the export contains Instagram reports and uses their own reporting dates. Other export categories are presented as searchable lists. The viewer does not fetch missing media or contact Instagram. Opening an external link leaves the viewer.

## Privacy and storage

The server binds to IPv4 loopback. Other users or programs on this computer may still access it while it runs. Stop it after use on shared machines. The index and thumbnail cache contain private data in plain form. Browser history can contain search terms.

Git ignores `content/`, including the original exports, generated `archive.sqlite` and `.cache/`. Keep independent backups of your exports. The index and thumbnails are disposable. Stop the server before removing either. Rebuild after adding or removing snapshots. Removing a snapshot does not clear cached thumbnails.

## Tests

```sh
python3 -m unittest discover -s tests -v
npm ci
npx playwright install chromium
npm test
```

Node.js is only needed for the browser tests. Set `CHROME_PATH` to use an installed Chrome executable instead of downloading Chromium. Both suites use generated data in temporary directories.

Icons are from [Lucide](https://lucide.dev) under the [included license](web/LICENSE-lucide).

The offline map uses Natural Earth land outlines from [world-atlas](https://github.com/topojson/world-atlas) under the [included license](web/LICENSE-world-atlas).
