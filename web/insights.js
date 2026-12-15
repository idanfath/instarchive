import {
  $,
  api,
  avatar,
  day,
  empty,
  esc,
  icon,
  label,
  link,
  num,
  options,
  page,
  snapshot,
  state,
} from "./ui.js";

const metrics = [
  ["messages", "Messages", "send"],
  ["liked_posts", "Likes", "heart"],
  ["stories", "Stories", "history"],
  ["saved_posts", "Saves", "bookmark"],
  ["post_comments", "Comments", "message-circle"],
  ["login_activity", "Logins", "shield"],
];
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthName = (key, short = false) =>
  new Date(key + "-01T12:00:00").toLocaleDateString("en-US", {
    month: short ? "short" : "long",
    year: "numeric",
  });
const spectrum = ["#6839df", "#b933cb", "#e12682", "#fa665a", "#ff9f38"];
const gradient = (id, colors, vertical = false) =>
  `<linearGradient id="${id}" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join("")}</linearGradient>`;
const heading = (symbol, title) => `<h2>${icon(symbol, 20)}${title}</h2>`;
const sum = (values) => values.reduce((a, b) => a + b, 0);

function series(months, year) {
  const selected = months.filter((m) => !year || m.month.startsWith(year));
  const values = new Map(selected.map((m) => [m.month, m.total]));
  if (!selected.length) return [];
  const start = new Date(selected[0].month + "-01T00:00:00Z");
  const end = new Date(selected.at(-1).month + "-01T00:00:00Z");
  const points = [];
  while (start <= end) {
    const key = start.toISOString().slice(0, 7);
    points.push({ month: key, total: values.get(key) || 0 });
    start.setUTCMonth(start.getUTCMonth() + 1);
  }
  return points;
}

function timeline(points) {
  const peak = Math.max(...points.map((p) => p.total));
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = Math.max(1, Math.ceil(Math.ceil(peak / (4 * unit)) * unit));
  const high = 4 * step;
  const x = (i) =>
    points.length === 1 ? 500 : (1000 * i) / (points.length - 1);
  const y = (i) => 200 - (200 * points[i].total) / high;
  const coords = points.map((_, i) => [x(i), y(i)]);
  let path = "M" + x(0) + " " + y(0);
  for (let i = 1; i < points.length; i++) {
    const bend = (x(i) - x(i - 1)) * 0.31;
    path += ` C${x(i - 1) + bend} ${y(i - 1)} ${x(i) - bend} ${y(i)} ${x(i)} ${y(i)}`;
  }
  const ticks = Array.from(
    { length: 5 },
    (_, i) => `<span>${num(high - step * i)}</span>`,
  ).join("");
  const labelCount = Math.min(points.length, 7);
  const axis = Array.from({ length: labelCount }, (_, i) => {
    const key =
      points[
        Math.round((i * (points.length - 1)) / Math.max(1, labelCount - 1))
      ].month;
    return `<span>${monthName(key, true)}</span>`;
  }).join("");
  const html = `<div class="plot"><div class="scale">${ticks}</div><div class="trace" role="slider" tabindex="0" aria-label="Explore monthly totals" aria-valuemin="1" aria-valuemax="${points.length}">
 <svg class="curve" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
 <defs>${gradient("spectrum", spectrum)}${gradient("fade", ["white", "black"], true)}<mask id="shade"><rect width="1000" height="200" fill="url(#fade)"/></mask></defs>
 ${[0, 50, 100, 150, 200].map((y) => `<path d="M0 ${y}h1000" stroke="var(--line)" stroke-dasharray="4 5"/>`).join("")}
 <path d="${path} L${x(points.length - 1)} 200 L${x(0)} 200Z" mask="url(#shade)" fill="url(#spectrum)" opacity=".24"/>
 <path d="${path}" stroke="url(#spectrum)" stroke-width="3.2" vector-effect="non-scaling-stroke"/>
 <line id="guide" y2="200" stroke="var(--muted)" stroke-dasharray="3 5" opacity=".65"/>
 </svg><svg class="marker" width="100%" height="100%" aria-hidden="true"><circle r="11" fill="var(--accent)" opacity=".14"/><circle r="5.5" fill="var(--accent)" stroke="var(--bg)" stroke-width="2.5"/></svg>
 <div class="axis">${axis}</div></div></div>
 <details class="monthly"><summary>Monthly totals</summary><dl>${[...points]
   .reverse()
   .map(
     (p) => `<div><dt>${monthName(p.month)}</dt><dd>${num(p.total)}</dd></div>`,
   )
   .join("")}</dl></details>`;
  return { html, coords };
}
function explore(points, coords) {
  const plot = $(".trace");
  const peak = points.reduce(
    (best, p, i) => (p.total > points[best].total ? i : best),
    0,
  );
  let current;
  function focus(i) {
    current = i;
    const [x, y] = coords[i];
    const { month, total } = points[i];
    $("#guide").setAttribute("x1", x);
    $("#guide").setAttribute("x2", x);
    for (const c of plot.querySelectorAll("circle")) {
      c.setAttribute("cx", x / 10 + "%");
      c.setAttribute("cy", y / 2 + "%");
    }
    plot.setAttribute("aria-valuenow", i + 1);
    plot.setAttribute("aria-valuetext", monthName(month) + ", " + num(total));
    $("#point").innerHTML =
      `<span>${i === peak ? "Peak · " : ""}${monthName(month, true)}</span><strong>${num(total)}</strong>`;
  }
  focus(peak);
  plot.onpointermove = plot.onpointerdown = (e) => {
    const rect = plot.getBoundingClientRect();
    const i = Math.round(
      Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) *
        (points.length - 1),
    );
    if (i !== current) focus(i);
  };
  plot.onkeydown = (e) => {
    const keys = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: points.length - 1,
    };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    focus(Math.min(points.length - 1, Math.max(0, keys[e.key])));
  };
}

function patterns(hours, chats) {
  const weeks = weekdays.map(() => Array(12).fill(0));
  for (const { slot, total } of hours)
    weeks[(+slot[0] + 6) % 7][Math.floor(+slot.slice(1) / 2)] += total;
  const slots = weeks.flat();
  const peak = Math.max(...slots);
  const best = slots.indexOf(peak);
  const tip = (i) =>
    `${weekdays[Math.floor(i / 12)]} · ${String((i % 12) * 2).padStart(2, "0")}:00–${String((i % 12) * 2 + 2).padStart(2, "0")}:00 · ${num(slots[i])}`;
  const grid = weeks
    .map(
      (row, d) =>
        `<span>${weekdays[d]}</span>${row.map((value, h) => `<button class="tone${Math.ceil((6 * value) / peak)}" aria-label="${tip(d * 12 + h)}" tabindex="${best === d * 12 + h ? 0 : -1}"></button>`).join("")}`,
    )
    .join("");
  const rank = chats.length
    ? `<div class="ranking">${heading("message-circle", "Top conversations")}${chats.map((c) => `<a href="${esc(link("Messages", { thread: c.thread }))}">${avatar(c.name)}<span>${esc(c.name)}</span><b>${num(c.total)}</b>${icon("chevron-right", 16)}</a>`).join("")}</div>`
    : `<div>${heading("calendar-days", "By weekday")}${bars(weeks.map((v, i) => [weekdays[i], sum(v)]))}</div>`;
  return `<div class="patterns"><div>${heading("clock", "Active hours")}<div class="heat">${grid}<span></span>${["00", "04", "08", "12", "16", "20"].map((t) => `<b>${t}</b>`).join("")}</div><div class="legend"><span id="hour">${tip(best)}</span><span>Less ${[1, 2, 3, 4, 5, 6].map((n) => `<i class="tone${n}"></i>`).join("")} More</span></div></div>${rank}</div>`;
}
function wireHeat() {
  const cells = [...page.querySelectorAll(".heat button")];
  for (const [i, cell] of cells.entries()) {
    cell.onfocus =
      cell.onpointerenter =
      cell.onclick =
        () => {
          $("#hour").textContent = cell.getAttribute("aria-label");
        };
    cell.onkeydown = (e) => {
      const step = {
        ArrowDown: 12,
        ArrowUp: -12,
        ArrowLeft: -1,
        ArrowRight: 1,
      }[e.key];
      if (!step || !cells[i + step]) return;
      e.preventDefault();
      cell.tabIndex = -1;
      cells[i + step].tabIndex = 0;
      cells[i + step].focus();
    };
  }
}
function bars(data, percent = false) {
  const max = percent ? 100 : Math.max(...data.map(([, n]) => n), 1);
  return `<div class="ranks">${data.map(([key, n]) => `<div><span>${esc(key)}</span><svg width="100%" height="8" aria-hidden="true"><rect width="100%" height="8" rx="4" fill="var(--wash)"/><rect width="${(100 * n) / max}%" height="8" rx="4" fill="var(--accent)"/></svg><b>${num(n)}${percent ? "%" : ""}</b></div>`).join("")}</div>`;
}

function report(row) {
  const fields = (row?.body || "")
    .split("\n")
    .map((line) => line.match(/^(.+?): (.*)$/))
    .filter((m) => m && m[1] !== "timestamp")
    .map((m) => m.slice(1));
  return Object.fromEntries(fields);
}
function percentages(value) {
  return [...(value || "").matchAll(/([^,:]+): ([\d.]+)%/g)]
    .map((m) => [m[1].trim(), Number(m[2])])
    .filter(([, n]) => n >= 0 && n <= 100);
}
function audience(items) {
  const data = (kind) => report(items.find((i) => i.kind === kind));
  const reach = data("profiles_reached"),
    people = data("audience_insights"),
    activity = data("content_interactions");
  const percent = parseFloat(reach["Non-Followers"]);
  const ring =
    percent >= 0 && percent <= 100 && reach["Accounts Reached"]
      ? `<div class="reach-ring"><svg viewBox="0 0 140 140" aria-hidden="true"><defs>${gradient("ring", spectrum, true)}</defs><circle cx="70" cy="70" r="59" stroke="var(--wash)" stroke-width="11"/><circle cx="70" cy="70" r="59" stroke="url(#ring)" stroke-width="11" transform="rotate(-90 70 70)" pathLength="100" stroke-dasharray="${percent} 100"/></svg><div><strong>${percent}%</strong>of reach from<br>non-followers</div></div>`
      : "";
  const formatted = (value) =>
    /^\d+$/.test(value) ? num(Number(value)) : esc(value);
  const stats = [
    [reach, "Accounts Reached", "users"],
    [reach, "Impressions", "images"],
    [reach, "Profile visits", "circle-user-round"],
    [activity, "Content Interactions", "heart"],
    [people, "Followers", "users"],
    [people, "Follows", "arrow-up-right"],
    [people, "Unfollows", "arrow-left"],
    [activity, "Story Replies", "message-circle"],
  ].filter(([fields, k]) => fields[k]);
  const cities = percentages(people["Follower Percentage by City"]);
  const ages = percentages(
    people["Follower Percentage by Age for All Genders"],
  );
  const ranges = [
    ...new Set(
      items.map((i) => i.title.replace(/^Date Range: /, "")).filter(Boolean),
    ),
  ];
  return `<section class="audience"><div class="report-date">${icon("calendar-days", 18)}${esc(ranges.join(" · ") || "Instagram report")}${state.combined ? ` · Latest snapshot (${day(snapshot().day)})` : ""}</div>
 <div class="overview">${ring}<div class="totals">${stats.map(([fields, k, i]) => `<div>${icon(i, 18)}<span>${esc(k)}</span><strong>${formatted(fields[k])}</strong></div>`).join("")}</div></div>
 <div class="patterns">${cities.length ? `<div>${heading("users", "Top cities")}${bars(cities, true)}</div>` : ""}${ages.length ? `<div>${heading("circle-user-round", "Follower ages")}${bars(ages, true)}</div>` : ""}</div>
 ${items
   .map(
     (row) =>
       `<details><summary>${esc(label(row.kind))} · ${esc(row.title)}</summary><dl>${Object.entries(
         report(row),
       )
         .map(
           ([key, value]) =>
             `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`,
         )
         .join("")}</dl></details>`,
   )
   .join("")}</section>`;
}
export async function insights(args) {
  const available = metrics.filter(([kind]) =>
    state.counts.some((g) => g.kind === kind && g.total),
  );
  const reports = state.counts.some((g) => g.section === "Insights" && g.total);
  if (!available.length && !reports) {
    page.innerHTML = empty("No insights for this snapshot");
    return;
  }
  const showReports =
    reports && (args.view === "audience" || !available.length);
  const [kind, name] =
    available.find(([k]) => k === args.metric) || available[0] || [];
  const section = state.counts.find((g) => g.kind === kind)?.section;
  const data = showReports
    ? await api("items", { section: "Insights" })
    : await api("insights", { section, kind, year: args.year || "" });
  if (!$("#analysis")) {
    page.innerHTML = `<div id="analysis">
 ${reports && available.length ? `<div class="tabs"><a href="#Insights">${icon("chart-no-axes-column", 18)}Activity</a><a href="#Insights?view=audience">${icon("users", 18)}Audience & reach</a></div>` : ""}
 <div id="measures">${available.map(([k, n, s]) => `<a data-metric="${k}">${icon(s, 17)}${n}</a>`).join("")}</div>
 <div id="breakdown"></div></div>`;
  }
  page
    .querySelectorAll(".tabs a")
    .forEach((a, i) =>
      a.classList.toggle("selected", i === Number(showReports)),
    );
  $("#measures").hidden = showReports;
  const output = $("#breakdown");
  if (showReports) {
    output.innerHTML = audience(data.items);
    return;
  }
  const years = [
    ...new Set(data.months.map((m) => m.month.slice(0, 4))),
  ].reverse();
  const year = years.includes(args.year) ? args.year : "";
  for (const a of page.querySelectorAll("[data-metric]")) {
    a.href = link("Insights", { metric: a.dataset.metric, year });
    if (a.dataset.metric === kind) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  }
  const points = series(data.months, year);
  if (!points.length) {
    output.innerHTML = empty("No dated records");
    return;
  }
  const total = sum(points.map((p) => p.total));
  const graph = timeline(points);
  if (!$("#period")) {
    output.innerHTML = `<section class="timeline"><div class="trend-head"><div><h2 id="volume"></h2><p id="span"></p></div><label class="picker">${icon("calendar-days", 17)}<select aria-label="Year" id="period"></select></label></div><div id="point"></div><div id="trend"></div></section><div id="patterns"></div>`;
  }
  $("#period").innerHTML = options(
    [["", "All years"], ...years.map((y) => [y, y])],
    year,
  );
  $("#period").onchange = (e) =>
    (location.hash = link("Insights", { metric: kind, year: e.target.value }));
  $("#volume").innerHTML =
    `<strong>${num(total)}</strong> ${name.toLowerCase()}`;
  $("#span").textContent = [...new Set([points[0].month, points.at(-1).month])]
    .map((k) => monthName(k, true))
    .join(" – ");
  $("#trend").innerHTML = graph.html;
  $("#patterns").innerHTML = patterns(data.hours, data.chats);
  explore(points, graph.coords);
  wireHeat();
}
