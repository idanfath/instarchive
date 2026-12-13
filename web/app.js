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
  options,
  page,
  pager,
  rowHTML,
  snapshot,
  state,
} from "./ui.js";
import { connections } from "./connections.js";
import { activity } from "./activity.js";
import { changes } from "./changes.js";
import { insights } from "./insights.js";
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
function setupNavigation() {
  const s = snapshot();
  const accounts = [...new Set(state.catalog.map((a) => a.account))];
  $("#sidebar").innerHTML =
    `<a class="brand" href="#Gallery"><img src="/mark.svg" alt="" width="34" height="34">Instagram <span>Archive</span></a>
 <nav>${Object.entries(routes)
   .map(([k, v]) => `<a href="#${k}">${icon(v, 22)}${names[k] || k}</a>`)
   .join("")}</nav>
 <div class="bottom"><button id="theme"></button>
 <label class="account">${avatar(s.account)}<span>@${esc(s.account)}</span>${icon("chevrons-up-down", 16)}<select aria-label="Switch account" id="account">${options(
   accounts.map((a) => [a, "@" + a]),
   s.account,
 )}</select></label></div>`;
  $("#account").disabled = accounts.length === 1;
  $("#account").onchange = (e) =>
    select(state.catalog.find((a) => a.account === e.target.value).id);
  function themeButton() {
    const dark = document.documentElement.dataset.theme === "dark";
    $("#theme").innerHTML =
      icon(dark ? "sun" : "moon") + (dark ? "Light" : "Dark") + " mode";
  }
  themeButton();
  $("#theme").onclick = () => {
    localStorage.theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    theme();
    themeButton();
  };
  $("#bar").innerHTML =
    `<button id="menu" aria-label="Menu" aria-controls="sidebar" aria-expanded="false">${icon("menu", 25)}</button><h1></h1>
 <label class="picker snapshot">${icon("history", 18)}<select aria-label="Snapshot" id="snapshot"></select></label>`;
  $("#snapshot").onchange = (e) => select(+e.target.value);
  $("#menu").onclick = () =>
    setDrawer(!document.body.classList.contains("open"));
}
function setDrawer(open) {
  document.body.classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
}
function snapshotOption(a) {
  const duplicate = state.catalog.some(
    (b) => b.id !== a.id && b.account === a.account && b.day === a.day,
  );
  return [a.id, day(a.day) + (duplicate ? " · " + a.folder : "")];
}
function syncAccount(s) {
  $("#account").value = s.account;
  $(".account .avatar").textContent = s.account[0].toUpperCase();
  $(".account span:nth-child(2)").textContent = "@" + s.account;
  $("#snapshot").innerHTML = options(
    state.catalog.filter((a) => a.account === s.account).map(snapshotOption),
    s.id,
  );
  $("#snapshot").disabled = $("#snapshot").length === 1;
}
function highlight(route) {
  const current = $("nav [aria-current]");
  const next = $('nav a[href="#' + route + '"]');
  if (next === current) return;
  current?.removeAttribute("aria-current");
  next.setAttribute("aria-current", "page");
  $("h1").textContent = names[route] || route;
}
async function records(route, args) {
  const search = route === "Search";
  const groups = state.counts.filter((g) => g.section === route);
  const preferred = {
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
  const data =
    search && !q
      ? null
      : await api("items", { kind, section, q, offset: args.offset || 0 });
  if (!$("#findForm") || page.dataset.list !== route) {
    page.dataset.list = route;
    page.innerHTML =
      profile +
      `<form id="findForm"><label class="find">${icon("search", 19)}<input aria-label="Search records" type="search" value="${esc(q)}" placeholder="${search ? "Search messages, captions, people and activity" : "Search this list"}"></label>
 <select id="category" aria-label="Category"><button type="button"><selectedcontent></selectedcontent></button>${options(filters, search ? section : kind)}</select><button class="primary">Search</button></form><div id="results"></div>`;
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
  } else {
    $("#category").value = search ? section : kind;
    if ($("#findForm input").value !== q) $("#findForm input").value = q;
  }
  if (!data) {
    $("#findForm input").focus();
    $("#results").innerHTML = empty(
      "Search your archive",
      "Enter one or more words to search this snapshot.",
      "search",
    );
    return;
  }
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
async function render() {
  state.controller?.abort();
  state.controller = new AbortController();
  setDrawer(false);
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
  highlight(route);
  const switched = state.loaded !== s.id;
  localStorage.folder = s.folder;
  if (switched) {
    state.views = new Map();
    state.comparison = null;
    syncAccount(s);
    page.replaceChildren();
    page.removeAttribute("data-list");
    state.counts = await api("counts");
    state.loaded = s.id;
  }
  const reset =
    switched ||
    page.className !== route.toLowerCase() ||
    args.offset !== state.offset;
  const controller = state.controller;
  page.setAttribute("aria-busy", "true");
  try {
    if (route === "Gallery") await gallery(args);
    else if (route === "Connections") await connections(args);
    else if (route === "Activity") await activity(args);
    else if (route === "Messages") await messages(args);
    else if (route === "Changes") await changes(args);
    else if (route === "Insights") await insights(args);
    else await records(route, args);
    if (controller.signal.aborted) return;
    page.className = route.toLowerCase();
    state.offset = args.offset;
    if (reset) {
      const target =
        args.offset && page.querySelector("#diff-list,#feed,#directory");
      if (target) target.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    }
  } finally {
    if (!controller.signal.aborted) page.removeAttribute("aria-busy");
  }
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
  setupNavigation();
  history.scrollRestoration = "manual";
  window.onhashchange = () => render().catch(fail);
  document.onclick = (e) => {
    if (e.target.closest("nav a,main") && !e.target.closest("#menu"))
      setDrawer(false);
  };
  document.onkeydown = (e) => {
    if (e.key === "Escape") setDrawer(false);
  };
  await render();
}
start().catch(fail);
