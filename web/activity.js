import {
  $,
  api,
  avatar,
  date,
  empty,
  esc,
  icon,
  label,
  link,
  links,
  num,
  olderExport,
  options,
  page,
  rowHTML,
  time,
} from "./ui.js";
import { byKind, cached, controls, href, showRows, title } from "./explore.js";
const symbols = {
  reposts: "send",
  liked_posts: "heart",
  liked_comments: "message-circle",
  saved_posts: "bookmark",
  post_comments: "message-square-text",
  story_likes: "history",
  saved_collections: "folders",
  profile_searches: "search",
};
const pad = (n) => String(n).padStart(2, "0");
const start = (day) => +new Date(day + "T00:00:00");
function calendar(days, month, selected) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const max = Math.max(1, ...Object.values(days));
  const cells = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const key = month + "-" + pad(i + 1),
      n = days[key] || 0;
    const tip =
      date(start(key)) + " · " + num(n) + (n === 1 ? " record" : " records");
    return `<button title="${tip}" aria-label="${tip}" aria-pressed="${selected === key}" class="intensity${Math.ceil(5 * Math.sqrt(n / max))}" data-day="${key}" ${n ? "" : "disabled"}>${i + 1}</button>`;
  });
  return `<div class="cal-grid">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<small>${d}</small>`).join("")}${"<span></span>".repeat((first.getDay() + 6) % 7)}${cells.join("")}</div>`;
}
function rewind(days, year, leaders) {
  const months = Array(12).fill(0);
  for (const [key, n] of Object.entries(days))
    months[+key.slice(5, 7) - 1] += n;
  const peak = Math.max(1, ...months);
  const total = months.reduce((a, b) => a + b, 0);
  return `<div class="rewind"><div class="rewind-title">${title("sparkles", year + " rewind")}<span>${num(Object.keys(days).length)} active days</span></div>
 <div class="rewind-total"><strong>${num(total)}</strong> activity records</div>
 <div class="sparkbars">${months.map((n, i) => `<button data-month="${year}-${pad(i + 1)}" ${!n ? "disabled" : ""} title="${date(new Date(+year, i, 1), { month: "long" })} · ${num(n)}"><svg width="100%" height="74"><rect y="${74 - (72 * n) / peak}" width="100%" height="${(72 * n) / peak}" rx="4" fill="${n === peak ? "var(--accent)" : "var(--lavender)"}"/></svg><small>${date(new Date(+year, i, 1), { month: "short" })}</small></button>`).join("")}</div></div>
 ${
   leaders?.length
     ? `<div class="leaders">${title("heart", "Most liked creators")}${leaders
         .slice(0, 3)
         .map(
           ([name, n]) =>
             `<a href="${href("Activity", { year, creator: name, kind: "liked_posts" })}">${avatar(name)}<span>@${esc(name)}</span><b>${num(n)}</b>${icon("chevron-right", 16)}</a>`,
         )
         .join("")}</div>`
     : ""
 }`;
}
function activityRow(r) {
  if (!symbols[r.kind] || r.media.length) return rowHTML(r);
  const username = (r.title + "\n" + r.body).match(
    /(?:^|\n)Username: ([\w.]+)/,
  )?.[1];
  const heading = username
    ? "@" + username
    : r.title.replace(/^(Name|Comment): /, "") || label(r.kind);
  const body = username
    ? r.body
        .split("\n")
        .filter((v) => v.startsWith("Name: "))
        .map((v) => v.slice(6))
        .join(", ")
    : r.body;
  const origin = olderExport(r);
  return `<article class="action-row"><span>${icon(symbols[r.kind], 18)}</span><div><small>${esc(label(r.kind))} · ${date(r.stamp)} ${r.stamp ? time(r.stamp) : ""}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small><strong>${esc(heading)}</strong>${body ? `<p>${esc(body)}</p>` : ""}</div>${links(r)}</article>`;
}
async function collectionView(args) {
  const groups = await cached("collections");
  const index = groups[Number(args.collection)] ? Number(args.collection) : 0;
  const active = groups[index];
  if (!active) return empty("No saved collections");
  return `<div class="folder-list">${groups.map((g, i) => `<a href="${href("Activity", { view: "collections", collection: i })}" ${index === i ? 'aria-current="true"' : ""}>${icon("folder-heart", 18)}<span>${esc(g.name)}</span><b>${num(g.items.length)}</b></a>`).join("")}</div><section id="saved"><h2>${esc(active.name)}</h2>${active.items.map((r) => activityRow({ ...r, kind: "saved_collections", media: [] })).join("") || empty("This collection is empty")}</section>`;
}
export async function activity(args) {
  const groups = byKind("Activity");
  if (!groups.length) {
    page.innerHTML = empty("No activity in this snapshot");
    return;
  }
  const collections = args.view === "collections";
  const data = collections
    ? await collectionView(args)
    : await cached("activity");
  const years = [
    ...new Set((data.days || []).map((r) => r.day.slice(0, 4))),
  ].reverse();
  const year = years.includes(args.year) ? args.year : years[0];
  const days = {};
  for (const d of data.days || [])
    if (d.day.startsWith(year)) days[d.day] = (days[d.day] || 0) + d.total;
  const months = [
    ...new Set(Object.keys(days).map((d) => d.slice(0, 7))),
  ].reverse();
  const month = months.includes(args.month) ? args.month : months[0];
  const day = days[args.day] ? args.day : "";
  const params = {
    kind: args.kind || "",
    q: args.q || "",
    year: args.year || "",
    month: args.month || "",
    day,
    creator: args.creator || "",
  };
  const range = {};
  if (day || (args.year === year && year)) {
    const from =
      day || (args.month === month ? month + "-01" : year + "-01-01");
    const end = new Date(start(from));
    if (day) end.setDate(end.getDate() + 1);
    else if (args.month === month) end.setMonth(end.getMonth() + 1);
    else end.setFullYear(end.getFullYear() + 1);
    range.after = start(from);
    range.before = +end;
  }
  const result = collections
    ? null
    : await api("items", {
        ...params,
        ...range,
        section: "Activity",
        offset: args.offset || 0,
      });
  if (!$("#activity-page"))
    page.innerHTML = `<section id="activity-page" class="feature"><div class="tabs"><a href="#Activity">${icon("history", 18)}Timeline</a><a href="#Activity?view=collections">${icon("folders", 18)}Saved collections</a></div><div id="activity-view"></div></section>`;
  page
    .querySelectorAll(".tabs a")
    .forEach((a, i) =>
      a.classList.toggle("selected", i === Number(collections)),
    );
  const panel = $("#activity-view");
  if (collections) {
    panel.className = "collections";
    if (!$("#saved")) panel.innerHTML = data;
    else {
      const fresh = document.createElement("template");
      fresh.innerHTML = data;
      $("#saved").replaceWith(fresh.content.querySelector("#saved"));
      page.querySelectorAll(".folder-list a").forEach((a, i) => {
        if (i === Number(args.collection || 0))
          a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }
    return;
  }
  panel.className = "";
  if (!$("#activity-tools")) {
    panel.innerHTML = `<div class="duo" id="activity-overview"><div><div class="calendar-title"><select aria-label="Calendar month" id="calendar-month"></select><select aria-label="Activity year" id="activity-year"></select></div><div id="calendar"></div></div><div id="rewind"></div></div><div id="activity-tools"></div><div class="active-filters"></div><div id="feed"></div>`;
  }
  $("#activity-overview").hidden = !year;
  if (year) {
    $("#activity-year").innerHTML = options(
      years.map((y) => [y, y]),
      year,
    );
    $("#activity-year").onchange = (e) =>
      (location.hash = link("Activity", { year: e.target.value }));
    $("#calendar-month").innerHTML = options(
      months.map((m) => [m, date(start(m + "-01"), { month: "long" })]),
      month,
    );
    $("#calendar-month").onchange = (e) =>
      (location.hash = link("Activity", { year, month: e.target.value }));
    if ($("#calendar").dataset.month !== month) {
      $("#calendar").innerHTML = calendar(days, month, day);
      $("#calendar").dataset.month = month;
    }
    if ($("#rewind").dataset.year !== year) {
      $("#rewind").innerHTML = rewind(days, year, data.leaders[year]);
      $("#rewind").dataset.year = year;
    }
    for (const b of page.querySelectorAll("button[data-month]"))
      b.onclick = () =>
        (location.hash = link("Activity", { year, month: b.dataset.month }));
    for (const b of page.querySelectorAll("[data-day]")) {
      b.setAttribute("aria-pressed", b.dataset.day === day);
      b.onclick = () =>
        (location.hash = link("Activity", {
          year,
          month,
          day: b.dataset.day === day ? "" : b.dataset.day,
        }));
    }
  }
  controls(
    $("#activity-tools"),
    "Activity",
    params,
    [["", "All activity"], ...groups],
    "Search activity",
  );
  $(".active-filters").innerHTML =
    args.year || day || args.creator
      ? `<a class="chip" href="#Activity">${esc([day ? date(start(day)) : args.month ? date(start(month + "-01"), { year: "numeric", month: "long" }) : args.year, args.creator ? "@" + args.creator : ""].filter(Boolean).join(" · "))}${icon("x", 15)}</a>`
      : "";
  showRows($("#feed"), result, "Activity", params, activityRow);
}
