import {
  $,
  page,
  api,
  icon,
  options,
  asset,
  date,
  num,
  count,
  link,
  bindViewer,
  empty,
  fail,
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
  const month = args.month || "";
  if (
    reuse &&
    $("#gallery").dataset.month === month &&
    !$("#more").hasAttribute("aria-busy")
  )
    return;
  const months = reuse
    ? state.months
    : await api("months", { section: "Gallery", kind });
  const filtered = months.find((m) => m.month === month);
  const total = filtered?.total ?? count("Gallery", kind);
  const start = filtered ? new Date(month + "-01T00:00:00") : null;
  const range = start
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
 <div class="tools"><span>${num(total)} ${kind === "stories" ? "stories" : "items"}</span><label class="picker">${icon("calendar-days", 17)}<select id="month" aria-label="Filter by month"></select></label></div>
 <section id="gallery" class="${kind === "stories" ? "portrait" : ""}"></section><div id="more"></div>`;
    $("#month").onchange = (e) =>
      (location.hash = link("Gallery", { kind, month: e.target.value }));

    state.months = months;
    if (!reuse)
      $("#month").innerHTML = options(
        [
          ["", "All dates"],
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
    if (state.controller.signal.aborted) return;
    if (!all.length) mount();
    all.push(...data.items);
    const target = $("#gallery");
    if (!all.length)
      target.innerHTML = empty(
        "No media in this export",
        "Try another collection or snapshot.",
        "image",
      );
    for (const row of data.items) {
      const title = date(row.stamp, { year: "numeric" });
      if (title !== previous) {
        target.insertAdjacentHTML(
          "beforeend",
          `<h2>${title}</h2><div class="grid"></div>`,
        );
        previous = title;
      }
      const a = row.media[0];
      target.lastElementChild.insertAdjacentHTML(
        "beforeend",
        `<button class="tile" data-open="${row.id}" aria-label="View ${date(row.stamp)}"><span class="tiledate">${date(row.stamp, { day: "numeric", month: "short" })}</span>${asset(a, true)}<span class="type">${row.media.length > 1 ? icon("layers", 18) : a?.type === "video" ? icon("play", 16) : ""}</span></button>`,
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
