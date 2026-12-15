import {
  $,
  page,
  api,
  icon,
  options,
  asset,
  date,
  day,
  num,
  count,
  link,
  esc,
  bindViewer,
  empty,
  fail,
  olderExport,
  state,
} from "./ui.js";
const tabs = [
  ["stories", "Stories", "history"],
  ["posts", "Posts", "grid-3x3"],
  ["reels", "Reels", "video"],
  ["archived_posts", "Archived", "archive"],
  ["recently_deleted_content", "Recently deleted", "clock"],
];
export async function gallery(args) {
  const kind = tabs.find(([k]) => k === args.kind)?.[0] || "stories";
  const reuse = $("#gallery") && $("#gallery").dataset.kind === kind;
  const view = ["calendar", "memory"].includes(args.view) ? args.view : "grid";
  const now = new Date();
  const today = [now.getMonth() + 1, now.getDate()]
    .map((v) => String(v).padStart(2, "0"))
    .join("-");
  const memory = /^\d{2}-\d{2}$/.test(args.day) ? args.day : today;
  const months = reuse
    ? state.months
    : await api("months", { section: "Gallery", kind });
  const month =
    view === "memory"
      ? ""
      : months.find((m) => m.month === args.month)?.month ||
        (view === "calendar" ? months[0]?.month : "") ||
        "";
  const filtered = months.find((m) => m.month === month);
  const total = filtered?.total ?? count("Gallery", kind);
  const start = filtered ? new Date(month + "-01T00:00:00") : null;
  const range =
    view === "memory"
      ? { memory, before: +new Date(now.getFullYear(), 0, 1), summary: 1 }
      : start
        ? {
            after: +start,
            before: +new Date(start.getFullYear(), start.getMonth() + 1, 1),
          }
        : {};
  function mount() {
    if (!$("#gallery"))
      page.innerHTML = `<div class="tabs">${tabs
        .filter(([k]) => k !== "reels" || count("Gallery", k))
        .map(
          ([k, title, i]) =>
            `<a data-kind="${k}" href="${link("Gallery", { kind: k })}" class="${k === kind ? "selected" : ""}">${icon(i, 18)}${title}</a>`,
        )
        .join("")}</div>
 <div class="archive-modes"></div><div class="tools"><span>${num(total)} ${kind === "stories" ? "stories" : "items"}</span><label class="picker">${icon("calendar-days", 17)}<select id="month" aria-label="Filter by month"></select></label><label id="anniversary">Day <input type="date" aria-label="Anniversary date"></label></div>
 <section id="gallery" class="${kind === "stories" ? "portrait" : ""}"></section><div id="more"></div>`;
    $(".archive-modes").innerHTML = [
      ["grid", "grid-3x3", "Grid"],
      ["calendar", "calendar-days", "Calendar"],
      ["memory", "sparkles", "On this day"],
    ]
      .map(
        ([v, i, l]) =>
          `<a href="${esc(link("Gallery", { kind, view: v, month }))}" ${view === v ? 'aria-current="page"' : ""}>${icon(i, 16)}${l}</a>`,
      )
      .join("");
    $("#anniversary").hidden = view !== "memory";
    $(".tools .picker").hidden = view === "memory";
    $("#anniversary input").value =
      (memory === "02-29" ? 2000 : now.getFullYear()) + "-" + memory;
    $("#anniversary input").onchange = (e) => {
      if (e.target.value)
        location.hash = link("Gallery", {
          kind,
          view,
          day: e.target.value.slice(-5),
        });
    };
    $("#month").onchange = (e) =>
      (location.hash = link("Gallery", { kind, view, month: e.target.value }));

    state.months = months;
    $("#month").innerHTML = options(
      [
        ...(view === "calendar" ? [] : [["", "All dates"]]),
        ...months.map((m) => [
          m.month,
          date(m.month + "-01T12:00:00", { month: "long", year: "numeric" }),
        ]),
      ],
      month,
    );
    $("#month").value = month;
    for (const tab of page.querySelectorAll(".tabs a")) {
      tab.classList.toggle("selected", tab.dataset.kind === kind);
    }
    $(".tools span").textContent =
      num(total) + " " + (kind === "stories" ? "stories" : "items");
    $("#gallery").dataset.kind = kind;
    $("#gallery").dataset.month = month;
    $("#gallery").classList.toggle("portrait", kind === "stories");
    $("#gallery").replaceChildren();
  }
  const all = [];
  let previous = "",
    busy = false;

  async function load() {
    if (busy) return;
    busy = true;
    if (all.length) $("#more").setAttribute("aria-busy", "true");
    const data = await api("items", {
      section: "Gallery",
      kind,
      ...range,
      offset: all.length,
    });
    while (view === "calendar" && data.more) {
      const next = await api("items", {
        section: "Gallery",
        kind,
        ...range,
        offset: data.items.length,
      });
      data.items.push(...next.items);
      data.more = next.more;
    }
    if (state.controller.signal.aborted) return;
    if (!all.length) mount();
    all.push(...data.items);
    const target = $("#gallery");
    if (view === "memory")
      $(".tools span").textContent = num(data.total) + " memories";
    if (view === "calendar" && start) target.innerHTML = calendar(start, all);
    else if (!all.length && view === "memory")
      target.innerHTML = empty(
        "No memories on this day",
        "Choose another date to look back across years.",
        "sparkles",
      );
    else if (!all.length)
      target.innerHTML = empty(
        "No media in this export",
        "Try another collection or snapshot.",
        "image",
      );
    for (const row of view === "calendar" ? [] : data.items) {
      const title = date(row.stamp, { year: "numeric" });
      if (title !== previous) {
        target.insertAdjacentHTML(
          "beforeend",
          `<h2>${title}</h2><div class="grid"></div>`,
        );
        previous = title;
      }
      const a = row.media[0];
      const origin = olderExport(row);
      const snap = origin
        ? state.catalog.find((s) => s.id === row.snapshot)
        : null;
      target.lastElementChild.insertAdjacentHTML(
        "beforeend",
        `<button class="tile" data-open="${row.id}" aria-label="View ${date(row.stamp)}${origin ? ", " + origin : ""}"><span class="tiledate">${date(row.stamp, { day: "numeric", month: "short" })}</span>${asset(a, true)}<span class="type">${row.media.length > 1 ? icon("layers", 18) : a?.type === "video" ? icon("play", 16) : ""}</span>${snap ? `<span class="tileorigin" title="${esc(origin)}">${icon("history", 12)}${esc(day(snap.day))}</span>` : ""}</button>`,
      );
    }
    bindViewer(all);
    $("#more").innerHTML = data.more ? "<button>Load more</button>" : "";
    if (data.more) $("#more button").onclick = () => load().catch(fail);
    $("#more").removeAttribute("aria-busy");
    busy = false;
  }
  await load();
}

function calendar(start, rows) {
  const days = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const groups = Map.groupBy(rows, (r) => new Date(r.stamp).getDate());
  return `<div class="month-grid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((s) => "<small>" + s + "</small>").join("")}${"<i></i>".repeat((start.getDay() + 6) % 7)}${Array.from(
    { length: days },
    (_, index) => {
      const day = index + 1,
        list = groups.get(day);
      if (!list) return `<span>${day}</span>`;
      const first = list[0];
      return `<button data-open="${first.id}" aria-label="${date(first.stamp)}, ${list.length} items">${asset(first.media[0], true)}<b>${day}</b>${list.length > 1 ? `<small>${icon("layers", 13)} ${list.length}</small>` : ""}</button>`;
    },
  ).join("")}</div>`;
}
