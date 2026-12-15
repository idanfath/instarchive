import {
  $,
  accountSnapshots,
  api,
  asset,
  avatar,
  count,
  date,
  day,
  empty,
  esc,
  icon,
  label,
  link,
  links,
  num,
  olderExport,
  page,
  rowHTML,
  snapshot,
  state,
  time,
} from "./ui.js";
import { byKind, controls, href, showRows, title } from "./explore.js";

const shortcuts = {
  Account: [
    ["profile_changes", "History", "history"],
    ["personal_information", "Details", "circle-user-round"],
    ["devices", "Devices", "smartphone"],
    ["recommended_topics", "Topics", "sparkles"],
  ],
  Security: [
    ["login_activity", "Logins", "log-in"],
    ["logout_activity", "Logouts", "log-out"],
    ["password_change_activity", "Passwords", "key-round"],
    ["profile_privacy_changes", "Privacy", "shield"],
    ["profile_status_changes", "Status", "history"],
  ],
  Ads: [
    ["ads_viewed", "Ads seen", "eye"],
    ["ads_clicked", "Clicks", "arrow-up-right"],
    ["videos_watched", "Watch history", "video"],
    ["posts_viewed", "Posts", "images"],
    ["your_activity_off_meta_technologies", "Off-Meta", "globe"],
    [
      "advertisers_using_your_activity_or_information",
      "Advertisers",
      "megaphone",
    ],
  ],
  Threads: [
    ["threads_and_replies", "Threads & replies", "at-sign"],
    ["liked_threads", "Likes", "heart"],
    ["saved_threads", "Saved", "bookmark"],
    ["threads_viewed", "Viewed", "eye"],
    ["followers", "Followers", "users"],
  ],
};
function values(r) {
  return Object.fromEntries(
    (r.title + "\n" + r.body).split("\n").flatMap((line) => {
      const key = line.indexOf(": ");
      return key < 0
        ? []
        : [[line.slice(0, key).toLowerCase(), line.slice(key + 2)]];
    }),
  );
}
function profile(data) {
  const s = snapshot();
  const snaps = accountSnapshots();
  const meta = state.combined
    ? `Combined from ${snaps.length} snapshots (${day(snaps.at(-1).day)} – ${day(s.day)})`
    : `Snapshot from ${day(s.day)}`;
  const details = state.combined
    ? snaps.map((a) => `${esc(a.folder)} (${day(a.day)})`).join(" · ")
    : `${esc(s.folder)} · Date from ${esc(s.source)} · ${num(s.files)} JSON files · ${num(s.missing)} unavailable media references`;
  return `<div class="identity"><div class="halo">${avatar(s.account)}</div><div><h2>@${esc(s.account)}</h2>
 <div class="totals">${[
   ["Gallery", "posts"],
   ["Connections", "followers"],
   ["Connections", "following"],
 ]
   .map(
     ([route, k]) =>
       `<a href="${href(route, { kind: k })}"><b>${num(count(route, k))}</b>${k}</a>`,
   )
   .join("")}</div>
 <strong>${esc(s.name)}</strong><p>${esc(s.bio)}</p>
 <small>${data.joined ? icon("cake", 16) + " Joined " + date(data.joined) + " · " : ""}${meta}</small></div></div>
 <details class="snapshot-info"><summary>Snapshot details</summary>${details}</details>`;
}
function ranks(list, route) {
  return list
    .map(
      ([name, n]) =>
        `<a class="ranking" href="${href(route, { kind: route === "Ads" ? "ads_viewed" : "login_activity", rank: name })}">${route === "Ads" ? avatar(name) : icon(["iPhone", "Android", "iPad"].includes(name) ? "smartphone" : "monitor", 18)}<span>${esc(name)}<svg aria-hidden="true"><rect width="100%" height="100%" rx="2.5"/><rect width="${(100 * n) / list[0][1]}%" height="100%" rx="2.5"/></svg></span><b>${num(n)}</b></a>`,
    )
    .join("");
}
function security({ devices, places }) {
  if (!devices.length && !places.length) return "";
  const pin = places[0];
  return `<div class="duo safety"><div>${title("shield-check", "Logins by platform")}${devices.length ? ranks(devices, "Security") : empty("No login records")}</div>
 <div>${title("map-pin", "Last known location")}${
   pin
     ? `<div class="atlas"><svg viewBox="0 0 360 180" aria-label="Approximate exported location" role="img"><image href="/world.svg" width="360" height="180"/><circle r="8"/><circle r="3"/></svg><button aria-label="Zoom map">${icon("plus", 18)}</button></div>
 <div class="place">${places.length > 1 ? `<select aria-label="Location">${places.map((p, i) => `<option value="${i}">${date(p.stamp)}</option>`).join("")}</select>` : date(pin.stamp)}<button>Show coordinates</button></div>`
     : empty("No location exported", "", "map-pin")
 }</div></div>`;
}
function setupMap(places) {
  if (!$(".atlas")) return;
  let zoom = false,
    reveal = false;
  const svg = $(".atlas svg"),
    button = $(".atlas button"),
    coords = $(".place button");
  function paint() {
    const p = places[+($(".place select")?.value || 0)];
    const x = 180 + p.lon,
      y = 90 - p.lat;
    svg.setAttribute(
      "viewBox",
      zoom
        ? `${Math.max(0, Math.min(270, x - 45))} ${Math.max(0, Math.min(135, y - 22.5))} 90 45`
        : "0 0 360 180",
    );
    svg
      .querySelectorAll("circle")
      .forEach((el) =>
        el.setAttribute(
          "transform",
          `translate(${x} ${y}) scale(${zoom ? 0.32 : 1})`,
        ),
      );
    button.innerHTML = icon(zoom ? "minus" : "plus", 18);
    button.setAttribute("aria-label", zoom ? "Zoom out" : "Zoom map");
    coords.textContent = reveal ? `≈ ${p.lat}°, ${p.lon}°` : "Show coordinates";
  }
  button.onclick = () => {
    zoom = !zoom;
    paint();
  };
  coords.onclick = () => {
    reveal = !reveal;
    paint();
  };
  if ($(".place select")) $(".place select").onchange = paint;
  paint();
}
function advertising({ ads, topics }) {
  if (!ads.length && !topics.length) return "";
  return `<div class="duo promotion"><div>${title("megaphone", "Most seen advertisers")}${ranks(ads, "Ads") || empty("No named ads")}</div>
 <div>${title("sparkles", "Recommended topics")}<div class="cloud">${topics
   .slice(0, 15)
   .map((t) => `<a href="${href("Search", { q: t })}">${esc(t)}</a>`)
   .join(
     "",
   )}</div>${topics.length ? `<a class="out" href="${href("Account", { kind: "recommended_topics" })}">All ${num(topics.length)} topics ${icon("arrow-right", 16)}</a>` : empty("No recommendations")}</div></div>`;
}
function threads() {
  return `<div class="thread-id"><span>${icon("at-sign", 38)}</span><div><h2>@${esc(snapshot().account)}</h2><small>${num(count("Threads", "followers"))} followers · ${num(count("Threads", "following"))} following</small></div></div>`;
}
function threadRow(r) {
  const f = values(r),
    mine = r.kind === "threads_and_replies";
  const name = mine
    ? snapshot().account
    : f.author || f.username || r.title || label(r.kind);
  const reply = f["in reply to username"];
  const action = shortcuts.Threads.find(([k]) => k === r.kind);
  const origin = olderExport(r);
  return `<article class="post">${avatar(name)}<div><header><strong>${esc(name)}</strong><small>${date(r.stamp)}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small></header>
 ${reply ? `<small>${icon("reply", 14)} Replying to @${esc(reply)}</small>` : ""}
 <p>${esc(mine ? r.title : r.body.replace(/^timestamp: .+$/gm, "").trim())}</p>
 ${r.media.length ? `<button data-open="${r.id}" aria-label="Open media">${asset(r.media[0], true)}</button>` : ""}
 <div class="post-meta">${icon(action?.[2] || "at-sign", 16)}${mine ? (reply ? "Reply" : "Thread") : esc(action?.[1] || label(r.kind))} ${links(r)}</div>
 ${mine ? `<details><summary>Post details</summary>${esc(r.body)}</details>` : ""}</div></article>`;
}
function timeline(r) {
  const f = values(r);
  const change = r.kind === "profile_changes";
  const action = shortcuts.Security.find(([k]) => k === r.kind);
  if (!change && !action) return rowHTML(r);
  const ua = f["user agent"] || "";
  const platform = ua.match(/Android|iPhone|iPad|Windows|Mac|Linux/i)?.[0];
  const name = change
    ? f.changed || r.title
    : label(r.kind) + (platform ? " · " + platform : "");
  const origin = olderExport(r);
  return `<article class="event"><span>${icon(change ? "pencil" : action[2], 17)}</span><div><small>${date(r.stamp)} ${r.stamp ? time(r.stamp) : ""}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small><strong>${esc(name)}</strong>
 ${change ? `<p>${esc(f["new value"] || "—")}</p>` : ""}
 <details><summary>Record details</summary>${esc(r.title + "\n" + r.body)} ${links(r)}</details></div></article>`;
}
function adRow(r) {
  const f = values(r);
  const name = f.username || f.name || f["advertiser name"] || f.title;
  if (!name || r.media.length) return rowHTML(r);
  const action = shortcuts.Ads.find(([k]) => k === r.kind);
  const origin = olderExport(r);
  return `<article class="ad-row">${avatar(name)}<div><strong>${esc(name)}</strong><small>${icon(action?.[2] || "eye", 15)} ${esc(action?.[1] || label(r.kind))} ${r.stamp ? " · " + date(r.stamp) : ""}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small><details><summary>Details</summary>${esc(r.title + "\n" + r.body)}</details></div>${links(r)}</article>`;
}
export async function records(route, args) {
  const groups = byKind(route);
  const tabs = shortcuts[route].filter(([k]) => count(route, k));
  const kind =
    groups.find(([k]) => k === args.kind)?.[0] ||
    tabs[0]?.[0] ||
    groups[0]?.[0];
  const initial = !$("#collection-" + route);
  const [summary, rows] = await Promise.all([
    initial && route !== "Threads" ? api("overview", { section: route }) : null,
    kind
      ? api("items", {
          section: route,
          kind,
          q: args.q || "",
          rank: args.rank || "",
          field: kind === "profile_changes" ? args.field || "" : "",
          offset: args.offset || 0,
        })
      : null,
  ]);
  if (initial) {
    const header = {
      Account: profile,
      Security: security,
      Ads: advertising,
      Threads: threads,
    }[route](summary);
    page.innerHTML = `<section class="feature collection" id="collection-${route}">${header}<div class="tabs">${tabs.map(([k, t, i]) => `<a data-kind="${k}" href="${href(route, { kind: k })}">${icon(i, 17)}${t} <small>${num(count(route, k))}</small></a>`).join("")}</div><div id="section-controls"></div>
 <div id="rank-filter"></div><div id="fields">${Object.entries(
   summary?.changes || {},
 )
   .sort((a, b) => b[1] - a[1])
   .map(
     ([field, n]) =>
       `<a data-field="${esc(field)}" href="${href(route, { kind: "profile_changes", field })}">${esc(field.replace(/^Profile /, ""))} · ${num(n)}</a>`,
   )
   .join("")}</div><div id="entries"></div></section>`;
    if (route === "Security") setupMap(summary.places);
  }
  if (!rows) {
    $("#entries").innerHTML = empty("No records in this snapshot");
    return;
  }
  page
    .querySelectorAll("[data-kind]")
    .forEach((a) => a.classList.toggle("selected", a.dataset.kind === kind));
  $("#fields").hidden = kind !== "profile_changes";
  page.querySelectorAll("[data-field]").forEach((a) => {
    const selected = a.dataset.field === args.field;
    a.classList.toggle("chosen", selected);
    a.href = link(route, {
      kind,
      ...(selected ? {} : { field: a.dataset.field }),
    });
  });
  const params = { kind, q: args.q || "" };
  const ranked = ["login_activity", "ads_viewed"].includes(kind) && args.rank;
  if (ranked) params.rank = args.rank;
  $("#rank-filter").innerHTML = ranked
    ? `<a class="chip" href="${href(route, { kind, q: params.q })}">${esc(args.rank)} ${icon("x", 15)}</a>`
    : "";
  if (kind === "profile_changes" && args.field) params.field = args.field;
  controls(
    $("#section-controls"),
    route,
    params,
    groups,
    "Search " + (route === "Account" ? "profile" : route.toLowerCase()),
  );
  const render =
    route === "Threads" ? threadRow : route === "Ads" ? adRow : timeline;
  showRows($("#entries"), rows, route, params, render);
}
