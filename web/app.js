import { records } from "./pages/sections.js";
import {
  $,
  accountSnapshots,
  api,
  avatar,
  day,
  empty,
  esc,
  fail,
  icon,
  options,
  page,
  snapshot,
  state,
} from "./components/ui.js";
import { connections } from "./pages/connections.js";
import { activity } from "./pages/activity.js";
import { changes } from "./pages/changes.js";
import { insights } from "./pages/insights.js";
import { gallery } from "./pages/gallery.js";
import { messages } from "./pages/messages.js";
import { search } from "./pages/search.js";

const routes = {
  Gallery: "images",
  Search: "search",
  Messages: "message-circle",
  Connections: "users",
  Activity: "heart",
  Changes: "git-compare-arrows",
  Insights: "chart-no-axes-column",
  Threads: "at-sign",
  Ads: "megaphone",
  Security: "shield",
  Account: "circle-user-round",
};
const names = {
  Gallery: "Archive",
  Activity: "Your activity",
  Ads: "Ads & topics",
  Account: "Profile",
};
const sections = [
  ["", ["Gallery", "Search", "Messages", "Connections", "Activity"]],
  ["Look back", ["Changes", "Insights"]],
  ["Account records", ["Threads", "Ads", "Security", "Account"]],
];
function theme() {
  document.documentElement.dataset.theme =
    localStorage.theme ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
function setupNavigation() {
  const s = snapshot();
  const accounts = [...new Set(state.catalog.map((a) => a.account))];
  $("#sidebar").innerHTML =
    `<a class="brand" href="#Gallery"><img src="/assets/icons/mark.svg" alt="" width="28" height="28">Instarchive</a>
 <nav aria-label="Main">${sections
   .map(
     ([title, keys]) =>
       (title ? `<small>${title}</small>` : "") +
       keys
         .map(
           (k) => `<a href="#${k}">${icon(routes[k], 18)}${names[k] || k}</a>`,
         )
         .join(""),
   )
   .join("")}</nav>
 <div class="bottom"><label class="account">${avatar(s.account)}<span>@${esc(s.account)}</span>${icon("chevrons-up-down", 16)}<select aria-label="Switch account" id="account">${options(
   accounts.map((a) => [a, "@" + a]),
   s.account,
 )}</select></label><button id="theme"></button></div>`;
  $("#account").disabled = accounts.length === 1;
  $("#account").onchange = (e) => {
    const snaps = accountSnapshots(e.target.value);
    select(snaps[0].id, snaps.length > 1);
  };
  function themeButton() {
    const dark = document.documentElement.dataset.theme === "dark";
    const name = (dark ? "Light" : "Dark") + " mode";
    $("#theme").innerHTML = icon(dark ? "sun" : "moon", 18);
    $("#theme").title = name;
    $("#theme").setAttribute("aria-label", name);
  }
  themeButton();
  $("#theme").onclick = () => {
    localStorage.theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    theme();
    themeButton();
  };
  $("#bar").innerHTML =
    `<button id="menu" aria-label="Menu" aria-controls="sidebar" aria-expanded="false">${icon("menu", 20)}</button><h1></h1>
 <label class="picker snapshot"><span>Snapshot</span><select aria-label="Snapshot" id="snapshot"></select></label>`;
  $("#snapshot").onchange = (e) => {
    if (e.target.value === "combined") select(accountSnapshots()[0].id, true);
    else select(+e.target.value, false);
  };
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
  const snaps = accountSnapshots(s.account);
  $("#account").value = s.account;
  $(".account .avatar").textContent = s.account[0].toUpperCase();
  $(".account span:nth-child(2)").textContent = "@" + s.account;
  const list = snaps.map(snapshotOption);
  if (snaps.length > 1) list.unshift(["combined", `Combined (${snaps.length})`]);
  $("#snapshot").innerHTML = options(
    list,
    state.combined && snaps.length > 1 ? "combined" : s.id,
  );
  $("#snapshot").disabled = snaps.length === 1;
}
function highlight(route) {
  const current = $("nav [aria-current]");
  const next = $('nav a[href="#' + route + '"]');
  if (next === current) return;
  current?.removeAttribute("aria-current");
  next.setAttribute("aria-current", "page");
  $("h1").textContent = names[route] || route;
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
  ) {
    state.sid = +args.source;
    state.combined = false;
  }
  const s = snapshot();
  highlight(route);
  const viewKey = state.combined ? "combined:" + s.id : String(s.id);
  const switched = state.loaded !== viewKey;
  localStorage.folder = state.combined ? "combined:" + s.account : s.folder;
  if (switched) {
    state.views = new Map();
    state.comparison = null;
    syncAccount(s);
    page.replaceChildren();
    page.removeAttribute("data-list");
    state.counts = await api("counts");
    state.loaded = viewKey;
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
    else if (route === "Search") await search(args);
    else await records(route, args);
    if (controller.signal.aborted) return;
    page.className = route.toLowerCase();
    state.offset = args.offset;
    if (reset) {
      const target =
        args.offset &&
        page.querySelector("#diff-list,#feed,#directory,#entries,#results");
      if (target) target.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    }
  } finally {
    if (!controller.signal.aborted) page.removeAttribute("aria-busy");
  }
}
function select(id, combined = false) {
  state.sid = id;
  state.combined = combined && accountSnapshots().length > 1;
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
  const saved = localStorage.folder || "";
  if (saved.startsWith("combined:")) {
    const snaps = accountSnapshots(saved.slice(9));
    if (snaps.length) {
      state.sid = snaps[0].id;
      state.combined = snaps.length > 1;
    }
  }
  if (!state.sid) {
    const match = state.catalog.find((a) => a.folder === saved);
    if (match) {
      state.sid = match.id;
      state.combined = false;
    } else {
      state.sid = state.catalog[0].id;
      state.combined = accountSnapshots().length > 1;
    }
  }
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
