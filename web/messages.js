import {
  $,
  api,
  avatar,
  asset,
  bindViewer,
  date,
  empty,
  esc,
  fail,
  icon,
  link,
  links,
  num,
  older,
  page,
  snapshot,
  time,
  pager,
} from "./ui.js";
function markActive() {
  const thread = $(".inbox").dataset.current;
  $(".chat.active")?.classList.remove("active");
  if (thread)
    page
      .querySelector(`.chat[data-thread="${CSS.escape(thread)}"]`)
      ?.classList.add("active");
}
function mountInbox(chats, merge, address) {
  page.innerHTML = `<section class="inbox"><div class="chats">
 <div class="chattools">
 <label class="find">${icon("search", 17)}<input type="search" placeholder="Find a chat" aria-label="Find a chat" id="filter"></label>
 <div class="pills"><button id="all" class="on">All ${num(chats.length)}</button><button id="requests">Requests</button></div>
 ${older().length ? `<a class="out" href="${address({ merge: merge ? "" : "1" })}">${merge ? "Show this snapshot only" : "Include earlier messages"}</a>` : ""}
 </div><div id="people"></div></div><div id="thread"></div></section>`;
  const people = $("#people");
  people.innerHTML =
    chats
      .map(
        (c) =>
          `<a href="${address({ thread: c.thread })}" class="chat" data-thread="${esc(c.thread)}">${avatar(c.name)}<div><strong>${esc(c.name)}</strong><span>${esc(c.body.split("\n")[0] || "Attachment")}</span></div><small>${date(c.stamp, { month: "short", day: "numeric" })}</small></a>`,
      )
      .join("") + empty("No chats found");
  const rows = chats.map((chat, i) => ({
    element: people.children[i],
    search: (chat.name + " " + chat.people).toLowerCase(),
    request: chat.folder === "message_requests",
  }));
  let requests = false;
  function list() {
    const term = $("#filter").value.trim().toLowerCase();
    let found = false;
    for (const row of rows) {
      const visible = (!requests || row.request) && row.search.includes(term);
      row.element.hidden = !visible;
      if (visible) found = true;
    }
    people.lastElementChild.hidden = found;
  }
  $("#filter").oninput = list;
  for (const id of ["all", "requests"])
    $("#" + id).onclick = () => {
      requests = id === "requests";
      $("#requests").classList.toggle("on", requests);
      $("#all").classList.toggle("on", !requests);
      list();
    };
  list();
}
const inboxes = new WeakMap();
export async function messages(args) {
  const merge = args.merge || "";
  const address = (args) => esc(link("Messages", { merge, ...args }));
  const existing = $(".inbox");
  const inbox = inboxes.get(existing);
  const reuse = inbox?.merge === merge;
  const chats = reuse ? inbox.chats : await api("chats", { merge });
  const active = chats.find((c) => c.thread === args.thread);
  const thread = active?.thread;
  const initial = active
    ? await api("items", {
        section: "Messages",
        thread,
        merge,
        jump: args.jump || "",
      })
    : null;
  if (!reuse) {
    mountInbox(chats, merge, address);
    inboxes.set($(".inbox"), { chats, merge });
  }
  const element = $(".inbox");
  element.classList.toggle("reading", Boolean(active));
  element.dataset.current = thread || "";
  markActive();
  if (!active) {
    $("#thread").innerHTML =
      `<div class="chat-intro"><div class="intro-icon">${icon("send", 39)}</div><h2>Your messages</h2><p>${num(chats.reduce((v, c) => v + c.total, 0))} messages across ${num(chats.length)} conversations</p><div class="recent">${chats
        .slice(0, 4)
        .map(
          (c) =>
            `<a href="${address({ thread: c.thread })}">${avatar(c.name)}<span>${esc(c.name)}</span></a>`,
        )
        .join("")}</div></div>`;
    return;
  }
  if (!reuse) $(".chat.active")?.scrollIntoView({ block: "nearest" });
  $("#thread").innerHTML =
    `<div class="threadtop"><a href="${address({})}" aria-label="Back to conversations">${icon("arrow-left")}</a>${avatar(active.name)}<div><strong>${esc(active.name)}</strong><small>${num(active.total)} messages</small></div><button id="lookup" aria-label="Search conversation">${icon("search")}</button><button id="info" aria-label="Conversation details">${icon("info")}</button></div>
 <form id="lookupForm" hidden><input type="search" placeholder="Search this conversation" aria-label="Search this conversation"><button>Search</button></form>
 <div id="stream"></div>
 <section id="chat-info" hidden><div class="info-top"><h2>Conversation details</h2><button aria-label="Close details" id="close-info">${icon("x")}</button></div>
 <div class="chat-profile">${avatar(active.name)}<h2>${esc(active.name)}</h2><small>${num(active.total)} messages · Latest ${date(active.stamp)}</small><details><summary>Participants</summary><p>${esc(active.people || active.name)}</p></details></div>
 <form id="jump-form"><label for="jump-date">${icon("calendar-days", 18)} Jump to date</label><input id="jump-date" type="date" required><button class="primary">Go</button></form><p id="jump-note" role="status"></p>
 <div class="pills"><button class="on" id="shared-media">${icon("images", 16)} Media</button><button id="shared-links">${icon("link", 16)} Links</button></div>
 <div id="shared"></div></section>`;
  const info = $("#chat-info");
  const shared = $("#shared");
  let sharedVersion = 0;
  async function sharedPage(only, offset = 0) {
    const token = ++sharedVersion;
    const data = await api("items", {
      section: "Messages",
      thread,
      merge,
      only,
      offset,
    });
    if (!info.isConnected || token !== sharedVersion) return;
    info.scrollTop = 0;
    $("#shared-media").classList.toggle("on", only === "media");
    $("#shared-links").classList.toggle("on", only === "links");
    shared.innerHTML = data.items.length
      ? `<div class="shared-${only}">${data.items.map((m) => (only === "links" ? `<div>${m.links.map((url) => `<a href="${esc(url)}" target="_blank" rel="noreferrer">${icon("arrow-up-right", 17)}<span>${esc(url)}</span></a>`).join("")}<button data-jump="${m.id}">${date(m.stamp)} · View message</button></div>` : m.media.map((a, i) => `<div><button data-open="${m.id}" data-slide="${i}" aria-label="Open attachment">${a.type === "audio" ? icon("audio-lines", 32) : asset(a, true)}${a.type === "video" ? icon("play", 19) : ""}</button><button data-jump="${m.id}" aria-label="View message">${date(m.stamp, { day: "numeric", month: "short" })} ${icon("arrow-right", 14)}</button></div>`).join(""))).join("")}</div>${pager(data)}`
      : empty(
          only === "links" ? "No shared links" : "No shared media",
          "",
          only === "links" ? "link" : "images",
        );
    bindViewer(data.items, shared);
    shared
      .querySelectorAll("[data-jump]")
      .forEach(
        (b) => (b.onclick = () => jumpTo({ jump: b.dataset.jump }).catch(fail)),
      );
    shared
      .querySelectorAll("[data-offset]")
      .forEach(
        (b) =>
          (b.onclick = () => sharedPage(only, +b.dataset.offset).catch(fail)),
      );
  }
  function closeInfo() {
    info.hidden = true;
    stream.inert = false;
    $(".threadtop").inert = false;
    sharedVersion++;
    bindViewer(visible, stream);
    $("#info").focus();
  }
  $("#info").onclick = () => {
    info.hidden = false;
    stream.inert = true;
    $(".threadtop").inert = true;
    $("#lookupForm").hidden = true;
    info.scrollTop = 0;
    $("#close-info").focus();
    sharedPage("media").catch(fail);
  };
  $("#close-info").onclick = closeInfo;
  info.onkeydown = (e) => {
    if (e.key === "Escape") closeInfo();
  };
  $("#shared-media").onclick = () => sharedPage("media").catch(fail);
  $("#shared-links").onclick = () => sharedPage("links").catch(fail);
  $("#jump-form").onsubmit = (e) => {
    e.preventDefault();
    jumpTo({ at: +new Date($("#jump-date").value + "T00:00:00") }).catch(fail);
  };
  async function jumpTo(params) {
    const data = await api("items", {
      section: "Messages",
      thread,
      merge,
      ...params,
    });
    if (!info.isConnected || info.hidden) return;
    if (!data.target) {
      $("#jump-note").textContent = "No messages on or after this date.";
      return;
    }
    term = "";
    $("#lookupForm").hidden = true;
    $("#lookupForm input").value = "";
    $("#jump-note").textContent = "";
    closeInfo();
    await read(0, data.target, data);
  }
  $("#lookup").onclick = () => {
    $("#lookupForm").hidden = !$("#lookupForm").hidden;
    if (!$("#lookupForm").hidden) $("#lookupForm input").focus();
    else if (term) {
      term = "";
      $("#lookupForm input").value = "";
      read().catch(fail);
    }
  };
  const stream = $("#stream");
  let visible = [];
  let term = "",
    version = 0;
  async function read(offset = 0, jump = "", firstPage) {
    const token = ++version;
    const data =
      firstPage ??
      (await api("items", {
        section: "Messages",
        thread,
        offset,
        jump,
        merge,
        q: term,
      }));
    if (token !== version || !stream.isConnected) return;
    visible = data.items;
    let previous = "",
      prior;
    stream.innerHTML =
      (data.more ? '<button id="earlier">Older messages</button>' : "") +
      data.items
        .reverse()
        .map((m) => {
          const mine = [snapshot().account, snapshot().name]
            .filter(Boolean)
            .includes(m.title);
          const stamp = date(m.stamp);
          const divider =
            previous !== stamp ? `<div class="divider">${stamp}</div>` : "";
          const grouped =
            previous === stamp &&
            prior?.title === m.title &&
            m.stamp - prior.stamp < 300000;
          prior = m;
          previous = stamp;
          return (
            divider +
            `<div class="message ${grouped ? "grouped" : ""} ${mine ? "mine" : ""} ${m.id === +jump ? "target" : ""}" id="m${m.id}" title="${time(m.stamp)}"><small>${esc(m.title)} · ${time(m.stamp)}${m.snapshot !== snapshot().id ? " · Earlier export" : ""}</small>
 ${m.media.map((a, i) => (a.type === "image" ? `<button data-open="${m.id}" data-slide="${i}" aria-label="Open photo">${asset(a)}</button>` : asset(a))).join("")}
 ${m.body || m.links.length || !m.media.length ? `<div class="bubble">${esc(m.body || (!m.links.length ? "No content in export" : ""))}${links(m)}</div>` : ""}
 ${m.reactions?.length ? `<div class="reactions">${m.reactions.map((r) => `<span title="${esc(r.actor)}" aria-label="${esc(r.actor)} reacted ${esc(r.emoji)}">${esc(r.emoji || "♡")}</span>`).join("")}</div>` : ""}
 ${term ? `<a class="out" href="${address({ thread, jump: m.id, merge: "", source: m.snapshot })}">View in context</a>` : ""}</div>`
          );
        })
        .join("") +
      (data.offset ? '<button id="later">Newer messages</button>' : "");
    if (!data.items.length) stream.innerHTML = empty("No matching messages");
    if ($("#earlier"))
      $("#earlier").onclick = () => read(data.offset + 60).catch(fail);
    if ($("#later"))
      $("#later").onclick = () =>
        read(Math.max(0, data.offset - 60)).catch(fail);
    if (info.hidden) bindViewer(data.items, stream);
    if ($(".target")) $(".target").scrollIntoView({ block: "center" });
    else stream.scrollTop = stream.scrollHeight;
  }
  $("#lookupForm").onsubmit = (e) => {
    e.preventDefault();
    term = $("#lookupForm input").value.trim();
    read().catch(fail);
  };
  await read(0, args.jump, initial);
}
