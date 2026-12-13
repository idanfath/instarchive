import {
  $,
  api,
  avatar,
  bindViewer,
  count,
  day,
  empty,
  esc,
  fail,
  icon,
  label,
  link,
  num,
  older,
  options,
  page,
  pager,
  rowHTML,
  snapshot,
  state,
} from "./ui.js";
import { gallery } from "./gallery.js";
import { messages } from "./messages.js";

const routes = {
  Gallery: "images",
  Search: "search",
  Messages: "message-circle",
  Connections: "users",
  Activity: "heart",
  Changes: "git-compare-arrows",
  Insights: "chart-no-axes-column",
  Threads: "at-sign",
  Ads: "bookmark",
  Security: "shield",
  Account: "circle-user-round",
};
const names = {
  Gallery: "Archive",
  Activity: "Your activity",
  Ads: "Ads & topics",
  Account: "Profile",
};
function theme() {
  document.documentElement.dataset.theme =
    localStorage.theme ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
function nav(route) {
  const s = snapshot(),
    dark = document.documentElement.dataset.theme === "dark";
  const accounts = [...new Set(state.catalog.map((a) => a.account))];
  $("#sidebar").innerHTML =
    `<a class="brand" href="#Gallery"><img src="/mark.svg" alt="" width="34" height="34">Instagram <span>Archive</span></a>
 <nav>${Object.entries(routes)
   .map(
     ([k, v]) =>
       `<a href="#${k}" ${route === k ? 'aria-current="page"' : ""}>${icon(v, 22)}${names[k] || k}</a>`,
   )
   .join("")}</nav>
 <div class="bottom"><button id="theme">${icon(dark ? "sun" : "moon")}${dark ? "Light" : "Dark"} mode</button>
 <label class="account">${avatar(s.account)}<span>@${esc(s.account)}</span>${icon("chevrons-up-down", 16)}<select aria-label="Switch account" id="account">${options(
   accounts.map((a) => [a, "@" + a]),
   s.account,
 )}</select></label></div>`;
  $("#account").onchange = (e) =>
    select(state.catalog.find((a) => a.account === e.target.value).id);
  $("#theme").onclick = () => {
    localStorage.theme = dark ? "light" : "dark";
    theme();
    nav(route);
  };
  $("#bar").innerHTML =
    `<button id="menu" aria-label="Menu">${icon("menu", 25)}</button><h1>${names[route] || route}</h1>
 <label class="picker snapshot">${icon("history", 18)}<select aria-label="Snapshot" id="snapshot">${options(
   state.catalog
     .filter((a) => a.account === s.account)
     .map((a) => [
       a.id,
       day(a.day) +
         (state.catalog.some(
           (b) => b.id !== a.id && b.account === s.account && a.day === b.day,
         )
           ? " · " + a.folder
           : ""),
     ]),
   s.id,
 )}</select></label>`;
  $("#snapshot").onchange = (e) => select(+e.target.value);
  $("#menu").onclick = () => document.body.classList.toggle("open");
}
async function records(route, args) {
  const search = route === "Search";
  const groups = state.counts.filter((g) => g.section === route);
  const preferred = {
    Connections: "followers",
    Account: "personal_information",
    Security: "login_activity",
  }[route];
  const kind = search
    ? ""
    : groups.find((g) => g.kind === (args.kind || preferred))?.kind ||
      groups[0]?.kind;
  const section = search ? args.section || "" : route;
  const q = args.q || "";
  const s = snapshot();
  const profile =
    route === "Account"
      ? `<div class="profile">${avatar(s.account)}<div><h2>@${esc(s.account)}</h2><p>${esc(s.name)} ${esc(s.bio)}</p><b>${num(count("Connections", "followers"))} followers · ${num(count("Connections", "following"))} following</b></div></div>
 <details><summary>Snapshot details</summary><p>${esc(s.folder)}<br>${day(s.day)} · Date from ${esc(s.source)}<br>${num(s.files)} JSON files · ${num(s.missing)} unavailable media references</p></details>`
      : "";
  if (!search && !groups.length) {
    page.innerHTML = empty("No records in this snapshot");
    return;
  }
  const filters = search
    ? [
        ["", "All sections"],
        ...[...new Set(state.counts.map((g) => g.section))].map((k) => [
          k,
          names[k] || k,
        ]),
      ]
    : groups.map((g) => [g.kind, label(g.kind) + " (" + num(g.total) + ")"]);
  page.innerHTML =
    profile +
    `<form id="findForm"><label class="find">${icon("search", 19)}<input aria-label="Search records" type="search" value="${esc(q)}" placeholder="${search ? "Search messages, captions, people and activity" : "Search this list"}"></label>
 <select id="category" aria-label="Category">${options(filters, search ? section : kind)}</select><button class="primary">Search</button></form><div id="results"></div>`;
  const submit = () => {
    location.hash = link(route, {
      [search ? "section" : "kind"]: $("#category").value,
      q: $("#findForm input").value.trim(),
    });
  };
  $("#findForm").onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  $("#category").onchange = submit;
  if (search && !q) {
    $("#findForm input").focus();
    $("#results").innerHTML = empty(
      "Search your archive",
      "Enter one or more words to search this snapshot.",
      "search",
    );
    return;
  }
  const data = await api("items", {
    kind,
    section,
    q,
    offset: args.offset || 0,
  });
  $("#results").innerHTML = data.items.map(rowHTML).join("") + pager(data);
  if (!data.items.length)
    $("#results").innerHTML = empty(
      "No results",
      "Try another category or a shorter search.",
    );
  bindViewer(data.items);
  page
    .querySelectorAll("[data-offset]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          (location.hash = link(route, { ...args, offset: b.dataset.offset }))),
    );
}
async function changes(args) {
  const list = older();
  if (!list.length) {
    const latest = state.catalog.find((s) => s.account === snapshot().account);
    if (latest.id !== state.sid) {
      page.innerHTML =
        empty(
          "This is the earliest snapshot",
          "Select a later export to see what changed.",
          "git-compare-arrows",
        ) +
        `<a class="out" href="${link("Changes", { source: latest.id, older: state.sid })}">Compare with ${day(latest.day)} ${icon("arrow-right", 16)}</a>`;
      return;
    }
    page.innerHTML = empty(
      "One more export needed",
      "Add another JSON export for @" +
        snapshot().account +
        " in its own folder under content/ and run python3 run.py --rebuild. Select the newer snapshot to compare them.",
      "git-compare-arrows",
    );
    return;
  }
  const id = list.find((a) => a.id === +args.older)?.id || list[0].id;
  const changes = await api("compare", { older: id });
  const selection = changes.find(
    (c) =>
      c.change === args.change &&
      c.kind === args.kind &&
      c.section === args.section,
  );
  const base = { older: id, source: state.sid };
  page.innerHTML = `<div class="tools"><label>Compare with <select id="older">${options(
    list.map((a) => [a.id, day(a.day) + " · " + a.folder]),
    id,
  )}</select></label></div>
  <p>Only categories present in both exports are compared. Missing records can reflect changed export ranges or usernames. They don’t prove deletion or an unfollow.</p>
  <div class="differences">${changes.map((c) => `<a class="${selection === c ? "chosen" : ""}" href="${esc(link("Changes", { ...base, kind: c.kind, section: c.section, change: c.change }))}">${esc(label(c.kind))} · ${num(c.total)} ${c.change.toLowerCase()}</a>`).join("") || empty("No differences in shared categories")}</div><div id="diff"></div>`;
  $("#older").onchange = (e) =>
    (location.hash = link("Changes", { older: e.target.value }));
  if (selection) {
    const { change, kind, section } = selection;
    const added = change === "Added";
    const data = await api("items", {
      sid: added ? state.sid : id,
      difference: added ? id : state.sid,
      section,
      kind,
      offset: args.offset || 0,
    });
    $("#diff").innerHTML = data.items.map(rowHTML).join("") + pager(data);
    bindViewer(data.items);
    page.querySelectorAll("[data-offset]").forEach(
      (b) =>
        (b.onclick = () =>
          (location.hash = link("Changes", {
            ...base,
            kind,
            section,
            change,
            offset: b.dataset.offset,
          }))),
    );
  }
}
async function insights(args) {
  const metrics = state.counts.filter((g) =>
    [
      "messages",
      "stories",
      "liked_posts",
      "post_comments",
      "saved_posts",
      "login_activity",
    ].includes(g.kind),
  );
  const metric = metrics.find((g) => g.kind === args.metric) || metrics[0];
  if (!metric) return records("Insights", args);
  const months = await api("months", {
    section: metric.section,
    kind: metric.kind,
  });
  const peak = Math.max(...months.map((m) => m.total));
  page.innerHTML = `<div class="tools"><h2>Monthly totals</h2><select aria-label="Metric" id="metric">${options(
    metrics.map((m) => [m.kind, label(m.kind)]),
    metric.kind,
  )}</select></div>
 <div class="chart">${months.map((m) => `<div><span>${m.month}</span><progress value="${m.total}" max="${peak}"></progress><strong>${num(m.total)}</strong></div>`).join("")}</div>
 ${state.counts.some((g) => g.section === "Insights") ? '<h2>Exported insights</h2><div id="organic"></div>' : ""}`;
  $("#metric").onchange = (e) =>
    (location.hash = link("Insights", { metric: e.target.value }));
  if ($("#organic")) {
    const data = await api("items", { section: "Insights" });
    $("#organic").innerHTML = data.items.map(rowHTML).join("");
  }
}
async function render() {
  state.controller?.abort();
  state.controller = new AbortController();
  document.body.classList.remove("open");
  $("#viewer").close();
  const [name, params] = location.hash.slice(1).split("?");
  const route = Object.hasOwn(routes, name) ? name : "Gallery";
  const args = Object.fromEntries(new URLSearchParams(params));
  if (
    args.source &&
    state.catalog.some(
      (a) => a.id === +args.source && a.account === snapshot().account,
    )
  )
    state.sid = +args.source;
  const s = snapshot();
  localStorage.folder = s.folder;
  if (state.loaded !== s.id) {
    state.counts = await api("counts");
    state.loaded = s.id;
  }
  nav(route);
  window.scrollTo(0, 0);
  page.className = route.toLowerCase();
  page.innerHTML = '<div class="loading">Loading…</div>';
  if (route === "Gallery") await gallery(args);
  else if (route === "Messages") await messages(args);
  else if (route === "Changes") await changes(args);
  else if (route === "Insights") await insights(args);
  else await records(route, args);
}
function select(id) {
  state.sid = id;
  history.replaceState(null, "", "#Gallery");
  render().catch(fail);
}
async function start() {
  theme();
  state.controller = new AbortController();
  state.catalog = await api("catalog");
  if (!state.catalog.length) {
    page.innerHTML = empty(
      "Add your first Instagram archive",
      "Extract a JSON export into content/ in its own folder. Restart with python3 run.py --rebuild.",
    );
    return;
  }
  state.sid = (
    state.catalog.find((a) => a.folder === localStorage.folder) ||
    state.catalog[0]
  ).id;
  window.onhashchange = () => render().catch(fail);
  document.onclick = (e) => {
    if (e.target.closest("nav a,main") && !e.target.closest("#menu"))
      document.body.classList.remove("open");
  };
  document.onkeydown = (e) => {
    if (e.key === "Escape") document.body.classList.remove("open");
  };
  await render();
}
start().catch(fail);
