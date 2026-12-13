export const $ = (s) => document.querySelector(s);
export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const icon = (name, size = 21) =>
  `<svg width="${size}" height="${size}" aria-hidden="true"><use href="/icons.svg#${name}"></use></svg>`;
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
  `<div class="empty">${icon(symbol, 35)}<h2>${esc(heading)}</h2><p>${esc(detail)}</p></div>`;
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
export const state = { catalog: [], counts: [], sid: 0 };
export const snapshot = () => state.catalog.find((s) => s.id === state.sid);
export const older = () =>
  state.catalog.filter(
    (s) =>
      s.account === snapshot().account &&
      (s.day < snapshot().day ||
        (s.day === snapshot().day && s.id < state.sid)),
  );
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
  const response = await fetch(
    "/api/" + route + "?" + new URLSearchParams({ sid: state.sid, ...args }),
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
  return `<article class="record"><div><small>${esc(r.chat || label(r.kind))} · ${date(r.stamp)} ${r.stamp ? time(r.stamp) : ""}</small><strong>${esc(heading)}</strong>${r.body ? `<p>${esc(r.body)}</p>` : ""}
 ${links(r)}${jump ? `<a class="out" href="${esc(jump)}">View conversation ${icon("arrow-right", 15)}</a>` : ""}
 </div>${r.media.length ? `<button class="mini" data-open="${r.id}" aria-label="Open media">${asset(r.media[0], true)}</button>` : ""}</article>`;
}
const viewer = $("#viewer");
let records = [],
  index = 0,
  slide = 0;
function paint() {
  const row = records[index],
    a = row.media[slide];
  viewer.innerHTML = `<div class="lightbox">
 <div class="lightbar"><span>${date(row.stamp)} · ${time(row.stamp)}</span><span>${a?.id ? `<a href="/original/${a.id}" aria-label="Download original" download>${icon("download")}</a>` : ""}<button aria-label="Close viewer" data-action="close">${icon("x", 25)}</button></span></div>
 <div class="stage"><button aria-label="Previous" data-action="prev" ${!index && !slide ? "disabled" : ""}>${icon("chevron-left", 28)}</button>
 <div class="frame">${asset(a)}</div>
 <button aria-label="Next" data-action="next" ${index === records.length - 1 && slide === row.media.length - 1 ? "disabled" : ""}>${icon("chevron-right", 28)}</button></div>
 <footer>${row.media.length > 1 ? `<b>${slide + 1} / ${row.media.length}</b> ` : ""}${esc([row.title, row.body].filter(Boolean).join(" · "))}</footer></div>`;
}
function move(dir) {
  const next = slide + dir;
  if (next >= 0 && next < records[index].media.length) slide = next;
  else if (records[index + dir]) {
    index += dir;
    slide = dir > 0 ? 0 : records[index].media.length - 1;
  } else return;
  paint();
}
viewer.onclick = (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (action === "close") viewer.close();
  if (action === "next" || action === "prev") move(action === "next" ? 1 : -1);
};
viewer.onkeydown = (e) => {
  if (e.target.matches("video,audio")) return;
  if (e.key === "ArrowRight") move(1);
  if (e.key === "ArrowLeft") move(-1);
};
viewer.onclose = () => viewer.replaceChildren();
export function bindViewer(rows, root = page) {
  records = rows.filter((r) => r.media.length);
  root.querySelectorAll("[data-open]").forEach(
    (b) =>
      (b.onclick = () => {
        index = records.findIndex((r) => r.id === +b.dataset.open);
        slide = Number(b.dataset.slide || 0);
        paint();
        viewer.showModal();
      }),
  );
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.("img,video,audio"))
      e.target.replaceWith(
        Object.assign(document.createElement("span"), {
          className: "unavailable",
          textContent: "Preview unavailable",
        }),
      );
  },
  true,
);
