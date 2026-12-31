export const $ = (s) => document.querySelector(s);
export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" aria-hidden="true"><use href="/assets/icons/icons.svg#${name}"></use></svg>`;
export const num = (n) => n.toLocaleString("en-US");
export const label = (k) =>
  ({
    recently_deleted_content: "Recently deleted",
    archived_posts: "Archived",
    message_requests: "Requests",
    personal_information: "Personal information",
  })[k] || k.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase());
export const date = (
  v,
  opts = { day: "numeric", month: "short", year: "numeric" },
) => (v ? new Date(v).toLocaleDateString("en-GB", opts) : "Undated");
export const day = (v) => date(v + "T12:00:00");
export const time = (v) =>
  new Date(v).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
export const avatar = (name) =>
  `<span class="avatar">${esc(Array.from(name || "?")[0].toUpperCase())}</span>`;
export const empty = (heading, detail = "", symbol = "archive") =>
  `<div class="empty">${icon(symbol, 24)}<h2>${esc(heading)}</h2><p>${esc(detail)}</p></div>`;
export const options = (list, value) =>
  list
    .map(
      ([v, l]) =>
        `<option value="${esc(v)}" ${String(value) === String(v) ? "selected" : ""}>${esc(l)}</option>`,
    )
    .join("");
export const link = (page, args = {}) =>
  "#" + page + "?" + new URLSearchParams(args);
export const page = $("#page");
export const state = { catalog: [], counts: [], sid: 0, combined: false };
export const snapshot = () => state.catalog.find((s) => s.id === state.sid);
export const accountSnapshots = (account = snapshot()?.account) =>
  state.catalog.filter((s) => s.account === account);
export const older = () =>
  state.catalog.filter(
    (s) =>
      s.account === snapshot().account &&
      (s.day < snapshot().day ||
        (s.day === snapshot().day && s.id < state.sid)),
  );
export function olderExport(row) {
  if (!state.combined || !row?.snapshot || row.snapshot === state.sid)
    return "";
  const snap = state.catalog.find((s) => s.id === row.snapshot);
  if (!snap) return "";
  return (row.copies > 1 ? "Last in " : "Only in ") + day(snap.day) + " export";
}
export const count = (section, kind) =>
  state.counts.find((r) => r.section === section && r.kind === kind)?.total ||
  0;
export function fail(error) {
  if (error.name !== "AbortError")
    page.innerHTML = empty(
      "Unable to load this view",
      error.message,
      "circle-alert",
    );
}
export async function api(route, args = {}) {
  const params = { sid: state.sid };
  if (
    state.combined &&
    !args.sid &&
    !args.difference &&
    !["catalog", "compare", "history"].includes(route)
  )
    params.combined = "1";
  const response = await fetch(
    "/api/" + route + "?" + new URLSearchParams({ ...params, ...args }),
    { signal: state.controller.signal },
  );
  if (!response.ok)
    throw Error(
      "Check that the local server is running and the index is current.",
    );
  return response.json();
}
export function asset(a, preview = false) {
  if (!a?.id)
    return `<span class="unavailable">${icon("image")}Media unavailable</span>`;
  if (preview)
    return `<img loading="lazy" decoding="async" alt="" src="/thumb/${a.id}">`;
  if (a.type === "image")
    return `<img loading="lazy" alt="Archived photo" src="/asset/${a.id}">`;
  const tag = a.type;
  return `<${tag} controls playsinline preload="metadata" src="/asset/${a.id}"></${tag}>`;
}
export const links = (row) =>
  row.links
    .map(
      (l) =>
        `<a class="out" href="${esc(l)}" rel="noreferrer" target="_blank">Open link ${icon("arrow-up-right", 14)}</a>`,
    )
    .join(" ");
export const pager = (data) =>
  `<div class="pager">${data.offset ? `<button data-offset="${Math.max(0, data.offset - 60)}">${icon("chevron-left", 17)} Newer</button>` : ""}${data.more ? `<button data-offset="${data.offset + 60}">Older ${icon("chevron-right", 17)}</button>` : ""}</div>`;
export function rowHTML(r) {
  const heading = r.title || r.chat || label(r.kind);
  if (r.section === "Connections" && !r.media.length) {
    return `<article class="record connection">${avatar(heading)}<div><strong>${esc(heading)}</strong>${r.body ? `<p>${esc(r.body)}</p>` : ""}${r.stamp ? `<small>${date(r.stamp)}</small>` : ""}</div>${r.links.length ? `<a class="out" aria-label="Open profile for ${esc(heading)}" target="_blank" rel="noreferrer" href="${esc(r.links[0])}">${icon("arrow-up-right", 19)}</a>` : ""}</article>`;
  }
  const jump = r.thread
    ? link("Messages", { thread: r.thread, jump: r.id, source: r.snapshot })
    : "";
  const origin = olderExport(r);
  return `<article class="record"><div><small>${esc(r.chat || label(r.kind))} · ${date(r.stamp)} ${r.stamp ? time(r.stamp) : ""}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small><strong>${esc(heading)}</strong>${r.body ? `<p>${esc(r.body)}</p>` : ""}
 ${links(r)}${jump ? `<a class="out" href="${esc(jump)}">View conversation ${icon("arrow-right", 15)}</a>` : ""}
 </div>${r.media.length ? `<button class="mini" data-open="${r.id}" aria-label="Open media">${asset(r.media[0], true)}</button>` : ""}</article>`;
}
