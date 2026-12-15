import {
  $,
  api,
  asset,
  bindViewer,
  date,
  empty,
  esc,
  fail,
  icon,
  label,
  link,
  num,
  olderExport,
  options,
  page,
  pager,
  state,
  time,
} from "./ui.js";
import { href } from "./explore.js";

export function highlight(text, q) {
  if (!q) return esc(text);
  const words = q.match(/[\p{L}\p{N}]+/gu);
  if (!words)
    return String(text)
      .split(q)
      .map(esc)
      .join("<mark>" + esc(q) + "</mark>");
  const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = words
    .slice(0, 24)
    .map(fold)
    .sort((a, b) => b.length - a.length);
  return String(text || "")
    .split(/([\p{L}\p{M}\p{N}]+)/u)
    .map((s, i) => {
      if (i % 2 === 0) return esc(s);
      const value = fold(s);
      const hit = terms.find((t) => value.startsWith(t));
      if (!hit) return esc(s);
      const chars = Array.from(s);
      let end = 0,
        length = 0;
      while (length < hit.length && end < chars.length)
        length += fold(chars[end++]).length;
      return (
        "<mark>" +
        esc(chars.slice(0, end).join("")) +
        "</mark>" +
        esc(chars.slice(end).join(""))
      );
    })
    .join("");
}
export function delayed(input, callback) {
  let timer;
  function run() {
    clearTimeout(timer);
    if (input.isConnected) callback(input.value.trim()).catch(fail);
  }
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 230);
  };
  input.form &&
    (input.form.onsubmit = (e) => {
      e.preventDefault();
      run();
    });
  return run;
}
function snippet(body, q) {
  const term = q.match(/[\p{L}\p{N}]+/u)?.[0] || q;
  const i = body.toLowerCase().indexOf(term.toLowerCase());
  return highlight(
    i > 12 ? "…" + body.slice(i - 10, i + 120) : body.slice(0, 150),
    q,
  );
}
export function matches(rows, q, merge) {
  return rows
    .map(
      (m) =>
        `<a class="hit" href="${href("Messages", { thread: m.thread, jump: m.id, merge, q })}"><b>${esc(m.chat)}</b><small>${date(m.stamp)}</small><span>${snippet(m.body, q)}</span></a>`,
    )
    .join("");
}

function result(m, q) {
  const head = m.title || m.chat || label(m.kind);
  const go = m.thread
    ? href("Messages", { thread: m.thread, jump: m.id, q })
    : "";
  const media = m.media.find((a) => a.id);
  const slide = m.media.indexOf(media);
  const origin = olderExport(m);
  return `<article class="found"><div><small>${highlight(m.chat || label(m.kind), q)} · ${date(m.stamp)} ${m.stamp ? time(m.stamp) : ""}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small><strong>${highlight(head, q)}</strong><p>${highlight(m.body, q)}</p>
 ${go ? `<a class="out" href="${go}">View conversation ${icon("arrow-right", 15)}</a>` : ""}
 ${m.links[0] ? `<a class="out" href="${esc(m.links[0])}" target="_blank" rel="noreferrer">Open link ${icon("arrow-up-right", 15)}</a>` : ""}</div>
 ${media ? `<button class="mini" aria-label="Preview media" data-open="${m.id}" data-slide="${slide}">${media.type === "audio" ? icon("audio-lines") : asset(media, true)}</button>` : ""}</article>`;
}
const sections = {
  Messages: "message-circle",
  Gallery: "images",
  Connections: "users",
  Activity: "heart",
  Account: "circle-user-round",
  Ads: "bookmark",
  Threads: "at-sign",
  Security: "shield",
  Insights: "chart-no-axes-column",
};
export async function search(args) {
  const q = args.q || "";
  const names = [...new Set(state.counts.map((g) => g.section))];
  const section = names.includes(args.section) ? args.section : "";
  const only = ["media", "links"].includes(args.only) ? args.only : "";
  const from = args.from || "",
    until = args.until || "";
  const inputValue = (v) => new Date(v + "T00:00:00");
  const start = inputValue(from),
    end = inputValue(until);
  end.setDate(end.getDate() + 1);
  const filter = { q, section, only, summary: 1, offset: args.offset || 0 };
  if (Number.isFinite(+start)) filter.after = +start;
  if (Number.isFinite(+end)) filter.before = +end;
  const invalid = +start >= +end;
  const data =
    !invalid && (q || only || from || until)
      ? await api("items", filter)
      : null;
  if (!$("#search-page")) {
    page.innerHTML = `<section id="search-page"><form id="findForm"><label class="find">${icon("search", 20)}<input type="search" aria-label="Search records" placeholder="Search conversations, people, captions…" autocomplete="off"></label>
 <select id="category" aria-label="Category"><button type="button"><selectedcontent></selectedcontent></button>${options([["", "All sections"], ...names.map((k) => [k, k])], section)}</select><button class="primary">Search</button></form>
 <div class="search-tools"><label>From <input id="from" type="date"></label><label>To <input id="until" type="date"></label><select id="only" aria-label="Content type">${options(
   [
     ["", "Any content"],
     ["media", "Media only"],
     ["links", "Links only"],
   ],
   only,
 )}</select><a href="#Search">Reset</a></div><div id="results"></div></section>`;
    const input = $("#findForm input");
    const run = delayed(input, async (value) => {
      const next = link("Search", {
        q: value,
        section: $("#category").value,
        only: $("#only").value,
        from: $("#from").value,
        until: $("#until").value,
      });
      if (location.hash !== next) location.hash = next;
    });
    for (const el of page.querySelectorAll("select,input[type=date]"))
      el.onchange = run;
    if (!q) input.focus({ preventScroll: true });
  }
  const input = $("#findForm input");
  if (
    document.activeElement !== input ||
    input.value.trim() === q ||
    !location.hash.includes("?")
  )
    input.value = q;
  $("#category").value = section;
  $("#only").value = only;
  $("#from").value = from;
  $("#until").value = until;
  if (!data || !data.items.length) {
    $("#results").innerHTML = invalid
      ? empty(
          "Check the date range",
          "The start date must come before or on the end date.",
        )
      : data
        ? empty(
            "No matches",
            "Try a shorter search or remove a filter.",
            "search",
          )
        : empty(
            "Find a moment",
            "Use quotes for an exact phrase, or choose dates to browse without a keyword.",
            "search",
          );
    return;
  }
  const groups = new Map();
  for (const r of data.items) {
    if (!groups.has(r.section)) groups.set(r.section, []);
    groups.get(r.section).push(r);
  }
  $("#results").innerHTML =
    `<div class="match-count">${num(data.total)} ${data.total === 1 ? "match" : "matches"} · Showing ${num(data.offset + 1)}–${num(data.offset + data.items.length)}</div>` +
    [...groups]
      .map(
        ([k, rows]) =>
          `<h2>${icon(sections[k] || "archive", 18)}${esc(k)} ${!section ? `<a href="${href("Search", { q, only, from, until, section: k })}">Show only</a>` : ""}</h2>${rows.map((r) => result(r, q)).join("")}`,
      )
      .join("") +
    pager(data);
  bindViewer(data.items);
  page
    .querySelectorAll("[data-offset]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          (location.hash = link("Search", {
            ...args,
            offset: b.dataset.offset,
          }))),
    );
}
