import {
  $,
  api,
  avatar,
  date,
  day,
  empty,
  esc,
  icon,
  link,
  num,
  page,
  rowHTML,
  snapshot,
  state,
} from "./ui.js";
import { cached, href, title, showRows, controls, byKind } from "./explore.js";

function network(rows, both) {
  const users = new Map();
  for (const row of rows) {
    const key = row.title.toLowerCase();
    if (!key) continue;
    if (!users.has(key))
      users.set(key, { name: row.title, url: JSON.parse(row.links)[0] });
    const user = users.get(key);
    user[row.kind] = row.stamp;
  }
  const list = [...users.values()];
  for (const user of list)
    user.group = !both
      ? ""
      : user.followers != null && user.following != null
        ? "mutual"
        : user.followers != null
          ? "fans"
          : "outgoing";
  return list;
}
const modeNames = {
  mutual: "Mutuals",
  fans: "Followers you don’t follow",
  outgoing: "Not following you back",
};
function breakdown(groups, kind) {
  const total = groups.reduce((n, g) => n + g[3], 0);
  let offset = 0;
  const arcs = groups
    .map(([key, , , n]) => {
      const part = (n / total) * 100;
      const arc = `<circle class="${key}" cx="70" cy="70" r="61" pathLength="100" stroke-dasharray="${part} 100" stroke-dashoffset="${-offset}"/>`;
      offset += part;
      return arc;
    })
    .join("");
  return `<div class="split"><div class="orbit"><svg viewBox="0 0 140 140" aria-hidden="true">${arcs}</svg><div><strong>${num(total)}</strong>people</div></div><div class="segments">${groups.map(([key, name, symbol, n]) => `<a class="${key}" href="${href("Connections", { kind: key })}" ${key === kind ? 'aria-current="true"' : ""}>${icon(symbol, 19)}<span>${name}</span><b>${num(n)}</b>${icon("chevron-right", 16)}</a>`).join("")}</div></div>`;
}
function history(rows) {
  const years = new Map();
  for (const row of rows) {
    if (!row.stamp) continue;
    const year = new Date(row.stamp).getFullYear();
    if (!years.has(year)) years.set(year, { followers: 0, following: 0 });
    years.get(year)[row.kind]++;
  }
  const max = Math.max(
    1,
    ...[...years.values()].flatMap((v) => Object.values(v)),
  );
  if (!years.size) return "";
  return `<div class="follow-years">${title("chart-spline", "Follow dates")}<div class="keys"><span>Followers</span><span>Following</span></div><div class="yearbars">${[
    ...years,
  ]
    .reverse()
    .map(
      ([year, v]) =>
        `<div><div>${Object.entries(v)
          .map(
            ([name, n]) =>
              `<button aria-label="${year} · ${name} · ${n}" title="${year} · ${name} · ${n}" data-year="${year}" data-list="${name}"><svg width="100%" height="100%"><rect y="${100 - (n / max) * 100}%" width="100%" height="${(n / max) * 100}%" rx="4"/></svg></button>`,
          )
          .join("")}</div><small>${year}</small></div>`,
    )
    .join(
      "",
    )}</div><small>Dates for connections in this snapshot</small></div>`;
}

export async function connections(args) {
  const rows = await cached("connections");
  const types = byKind("Connections");
  if (!types.length) {
    page.innerHTML = empty("No connections in this snapshot");
    return;
  }
  const paired = ["followers", "following"].every((k) =>
    types.some(([key]) => key === k),
  );
  const people = network(rows, paired);
  const groups = paired
    ? Object.entries(modeNames).map(([key, name], i) => [
        key,
        name,
        ["users-round", "user-plus", "user-minus"][i],
        people.filter((u) => u.group === key).length,
      ])
    : [];
  const filters = [...groups, ...types];
  const kind = filters.some(([key]) => key === args.kind)
    ? args.kind
    : groups[0]?.[0] || types[0][0];
  const year = ["followers", "following"].includes(kind)
    ? Number(args.year) || 0
    : 0;
  const params = { kind, q: args.q || "", year: year || "" };
  const custom = Object.hasOwn(modeNames, kind);
  const known = custom || ["followers", "following"].includes(kind);
  let data;
  if (known) {
    const list = people
      .filter((u) => (custom ? u.group === kind : u[kind] != null))
      .map((u) => ({
        ...u,
        stamp: custom ? Math.max(u.followers || 0, u.following || 0) : u[kind],
      }))
      .filter(
        (u) =>
          (!year || new Date(u.stamp).getFullYear() === year) &&
          u.name
            .toLowerCase()
            .includes(params.q.replace(/^@/, "").toLowerCase()),
      )
      .sort((a, b) => b.stamp - a.stamp);
    const offset = Math.max(0, +args.offset || 0);
    data = {
      items: list.slice(offset, offset + 60).map((u) => ({ ...u, media: [] })),
      offset,
      more: offset + 60 < list.length,
    };
  } else
    data = await api("items", {
      section: "Connections",
      kind,
      q: params.q,
      offset: args.offset || 0,
    });
  if (!$("#network")) {
    const note = state.combined
      ? `<p class="scope-note">${icon("history", 15)}Showing latest snapshot (${day(snapshot().day)}) — connections are point-in-time. <a class="out" href="#Changes">Compare snapshots ${icon("arrow-right", 14)}</a></p>`
      : "";
    page.innerHTML = `<section id="network" class="feature">${note}<div class="duo">${groups.length && people.length ? breakdown(groups, kind) : ""}${history(rows)}</div><div id="network-tools"></div><div id="year-filter"></div><div id="directory"></div></section>`;
    for (const b of page.querySelectorAll("[data-list]"))
      b.onclick = () =>
        (location.hash = link("Connections", {
          kind: b.dataset.list,
          year: b.dataset.year,
        }));
  }
  page.querySelectorAll(".segments a").forEach((a) => {
    const selected = a.classList.contains(kind);
    a.toggleAttribute("data-selected", selected);
    if (selected) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
  controls(
    $("#network-tools"),
    "Connections",
    params,
    filters,
    "Find a person",
  );
  $("#year-filter").innerHTML =
    year && known
      ? `<a class="chip" href="${href("Connections", { kind, q: params.q })}">${year} ${icon("x", 15)}</a>`
      : "";
  showRows(
    $("#directory"),
    data,
    "Connections",
    params,
    known
      ? (u) =>
          `<article class="person">${avatar(u.name)}<div><strong>${esc(u.name)}</strong><small>${[u.followers ? "Follows you since " + date(u.followers) : "", u.following ? "Following since " + date(u.following) : ""].filter(Boolean).join(" · ")}</small></div>${u.group ? `<span class="relation ${u.group}">${u.group === "mutual" ? "Mutual" : u.group === "fans" ? "Follower" : "Following"}</span>` : ""}${u.url ? `<a target="_blank" rel="noreferrer" aria-label="Open Instagram profile" href="${esc(u.url)}">${icon("arrow-up-right", 18)}</a>` : ""}</article>`
      : rowHTML,
  );
}
