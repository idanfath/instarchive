import {
  $,
  api,
  day,
  empty,
  esc,
  icon,
  label,
  link,
  num,
  older,
  options,
  page,
  snapshot,
  state,
} from "./ui.js";
import { cached, href, showRows, title } from "./explore.js";
const order = [
  "followers",
  "following",
  "messages",
  "stories",
  "posts",
  "saved_posts",
  "liked_posts",
  "post_comments",
  "close_friends",
  "blocked_profiles",
  "archived_posts",
  "recently_deleted_content",
  "reels",
];
const symbols = {
  followers: "users",
  following: "user-check",
  messages: "send",
  stories: "history",
  posts: "images",
  saved_posts: "bookmark",
  liked_posts: "heart",
  post_comments: "message-circle",
  close_friends: "star",
  blocked_profiles: "shield",
};
function evolution(history) {
  const points = history.filter((r) => r.kind === "followers");
  if (points.length < 2) return "";
  const max = Math.max(...points.map((p) => p.total)),
    min = Math.min(...points.map((p) => p.total));
  const coords = points.map((p, i) => [
    12 + (376 * i) / (points.length - 1),
    max === min ? 37 : 62 - (48 * (p.total - min)) / (max - min),
  ]);
  return `<section class="evolution">${title("trending-up", "Follower history")}<svg viewBox="0 0 400 76" role="img" aria-label="Followers across snapshots"><polyline stroke="var(--accent)" stroke-width="2.5" points="${coords.map((p) => p.join(",")).join(" ")}"/>${coords.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" stroke="var(--bg)" fill="var(--accent)"><title>${day(points[i].day)} · ${num(points[i].total)}</title></circle>`).join("")}</svg><div>${points.map((p) => `<span>${day(p.day)} <b>${num(p.total)}</b></span>`).join("")}</div></section>`;
}
function baseline(history) {
  const current = snapshot();
  const newer = state.catalog.filter(
    (s) => s.account === current.account && s.id !== current.id,
  );
  return `<div class="duo starting"><div><div class="stack">${icon("git-compare-arrows", 35)}</div><h2>${newer.length ? "Earliest snapshot" : "Your first snapshot"}</h2><p>${day(current.day)} · @${esc(current.account)}</p>
 ${newer.length ? `<a class="out" href="${href("Changes", { source: newer[0].id, older: current.id })}">Compare with ${day(newer[0].day)} ${icon("arrow-right", 17)}</a>` : "<p>Keep this export. Add the next one in a separate folder under <code>content/</code>, then restart with <code>python3 run.py --rebuild</code>.</p>"}
 </div><div>${evolution(history) || title("calendar-check", "Starting counts")}<div class="baseline">${order
   .slice(0, 8)
   .map((k) => history.find((r) => r.id === current.id && r.kind === k))
   .filter(Boolean)
   .map(
     (r) =>
       `<span>${icon(symbols[r.kind], 18)}${esc(label(r.kind))}<b>${num(r.total)}</b></span>`,
   )
   .join("")}</div></div></div>`;
}
function matrix(history, changes, base) {
  const totals = (id) =>
    new Map(history.filter((r) => r.id === id).map((r) => [r.kind, r.total]));
  const before = totals(base.older),
    after = totals(base.source);
  const rows = order.filter((k) => before.has(k) && after.has(k));
  if (!rows.length)
    return empty(
      "No comparable categories",
      "Choose exports with the same information types.",
    );
  return `<div class="matrix"><div class="matrix-head"><span>Category</span><span>Earlier</span><span>Later</span><span>Added</span><span>Missing</span></div>${rows
    .map((k) => {
      const cell = (change) => {
        const c = changes.find((r) => r.kind === k && r.change === change);
        if (!c) return "<span>—</span>";
        const text =
          label(k) + " · " + num(c.total) + " " + change.toLowerCase();
        return `<a class="${change}" data-category="${k}" href="${href("Changes", { ...base, kind: k, change, section: c.section })}" aria-label="${esc(text)}"><span class="sr">${esc(text)}</span>${icon(change === "Added" ? "plus" : "minus", 14)}${num(c.total)}</a>`;
      };
      return `<div><b>${icon(symbols[k] || "images", 18)}${esc(label(k))}</b><span>${num(before.get(k))}</span><span>${num(after.get(k))}</span>${cell("Added")}${cell("Missing")}</div>`;
    })
    .join("")}</div>`;
}
export async function changes(args) {
  const history = await cached("history");
  const list = older();
  if (!list.length) {
    page.innerHTML = `<section class="feature">${baseline(history)}</section>`;
    return;
  }
  const id = list.find((s) => s.id === +args.older)?.id || list[0].id;
  const base = { older: id, source: state.sid };
  if (state.comparison?.older !== id || state.comparison?.sid !== state.sid) {
    const changes = await api("compare", { older: id });
    state.comparison = { sid: state.sid, older: id, changes };
  }
  const changes = state.comparison.changes;
  const selected = changes.find(
    (c) =>
      c.kind === args.kind &&
      c.change === args.change &&
      c.section === args.section,
  );
  const added = selected?.change === "Added";
  const data = selected
    ? await api("items", {
        sid: added ? state.sid : id,
        difference: added ? id : state.sid,
        section: selected.section,
        kind: selected.kind,
        offset: args.offset || 0,
      })
    : null;
  if (!$("#change-view")) {
    page.innerHTML = `<section class="feature" id="change-view"><div class="compare-range"><label>${icon("history", 19)}<select aria-label="Earlier snapshot" id="older">${options(
      list.map((s) => [
        s.id,
        day(s.day) +
          (list.some((t) => t.day === s.day && t.id !== s.id)
            ? " · " + s.folder
            : ""),
      ]),
      id,
    )}</select></label>${icon("arrow-right", 21)}<b>${day(snapshot().day)}</b></div><div id="comparison"></div><div id="diff"></div></section>`;
    $("#older").onchange = (e) =>
      (location.hash = link("Changes", { older: e.target.value }));
  }
  if ($("#comparison").dataset.id !== String(id)) {
    $("#older").value = id;
    $("#comparison").dataset.id = id;
    $("#comparison").innerHTML =
      `<div class="compare-grid">${matrix(history, changes, base)}<div>${evolution(history)}<p>Only shared categories are shown. A different date range or username can make entries look missing. This alone doesn’t confirm a deletion or unfollow.</p></div></div>${changes.length ? "" : empty("No differences in shared categories")}`;
  }
  for (const a of page.querySelectorAll(".matrix a"))
    a.classList.toggle(
      "chosen",
      selected &&
        a.classList.contains(selected.change) &&
        a.dataset.category === selected.kind,
    );
  if (!selected) {
    $("#diff").replaceChildren();
    return;
  }
  $("#diff").innerHTML =
    `<div class="diff-title">${title(symbols[selected.kind] || "images", label(selected.kind) + " · " + num(selected.total) + " " + selected.change.toLowerCase())}<a href="${href("Changes", base)}" aria-label="Close details">${icon("x")}</a></div><div id="diff-list"></div>`;
  showRows($("#diff-list"), data, "Changes", { ...args, ...base });
  $(".diff-title").scrollIntoView({ block: "nearest" });
}
