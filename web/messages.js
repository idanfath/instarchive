import {
  $,
  accountSnapshots,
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
  olderExport,
  page,
  snapshot,
  state,
  time,
  pager,
} from "./ui.js";
import { highlight, delayed, matches } from "./find.js";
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
 <label class="find">${icon("search", 17)}<input type="search" placeholder="Chats and messages" aria-label="Find a chat" id="filter"></label>
 <div class="pills"><button id="all" class="on">All ${num(chats.length)}</button><button id="requests">Requests</button></div>
 ${!state.combined && older().length ? `<a class="out" href="${address({ merge: merge ? "" : "1" })}">${merge ? "Show this snapshot only" : "Include earlier messages"}</a>` : ""}
 </div><div id="people"></div><div id="inbox-results" hidden></div></div><div id="thread"></div></section>`;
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
  const filter = $("#filter"),
    results = $("#inbox-results");
  let generation = 0;
  async function searchInbox(q, offset = 0) {
    const request = ++generation;
    if (!q) return;
    const data = await api("items", {
      section: "Messages",
      q,
      merge,
      requests: requests ? "1" : "",
      body_only: 1,
      limit: 12,
      offset,
      summary: offset ? "" : 1,
    });
    if (
      request !== generation ||
      !results.isConnected ||
      filter.value.trim() !== q
    )
      return;
    results.hidden = false;
    if (!offset) {
      results.innerHTML = `<small>${num(data.total)} matching messages</small>`;
      results.scrollTop = 0;
    }
    results.querySelector("button")?.remove();
    results.insertAdjacentHTML("beforeend", matches(data.items, q, merge));
    if (data.more) {
      const button = document.createElement("button");
      button.className = "out";
      button.textContent = "More matches";
      button.onclick = () => searchInbox(q, offset + 12).catch(fail);
      results.append(button);
    }
  }
  const find = delayed(filter, searchInbox);
  const debounce = filter.oninput;
  filter.oninput = () => {
    list();
    results.hidden = true;
    debounce();
  };
  filter.onkeydown = (e) => {
    if (e.key === "Enter") find();
  };

  for (const id of ["all", "requests"])
    $("#" + id).onclick = () => {
      requests = id === "requests";
      $("#requests").classList.toggle("on", requests);
      $("#all").classList.toggle("on", !requests);
      list();
      results.hidden = true;
      find();
    };
  list();
}
const inboxes = new WeakMap();
export async function messages(args) {
  const merge = state.combined ? "" : args.merge || "";
  const address = (args) => esc(link("Messages", { merge, ...args }));
  const existing = $(".inbox");
  const inbox = inboxes.get(existing);
  const reuse = inbox?.merge === merge && inbox?.combined === state.combined;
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
    inboxes.set($(".inbox"), { chats, merge, combined: state.combined });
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
 <form id="lookupForm" hidden><input type="search" placeholder="Search this conversation" aria-label="Search this conversation"><span id="matches" role="status"></span><button type="button" id="prev-hit" disabled aria-label="Older match">${icon("chevron-left", 18)}</button><button type="button" id="next-hit" disabled aria-label="Newer match">${icon("chevron-right", 18)}</button><button type="button" id="close-find" aria-label="Close search">${icon("x", 18)}</button></form>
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
    scrollState();
  }
  $("#info").onclick = () => {
    info.hidden = false;
    stream.inert = true;
    $(".threadtop").inert = true;
    $("#lookupForm").hidden = true;
    newest.hidden = true;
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
    clearSearch();
    $("#lookupForm").hidden = true;
    $("#lookupForm input").value = "";
    $("#jump-note").textContent = "";
    closeInfo();
    read(data.target, data);
  }
  const stream = $("#stream"),
    form = $("#lookupForm"),
    input = $("#lookupForm input");
  const newest = document.createElement("button");
  newest.className = "to-latest";
  newest.innerHTML = icon("arrow-down", 17) + " Latest";
  newest.hidden = true;
  stream.after(newest);
  const base = { section: "Messages", thread, merge };
  let visible = [],
    offset = 0,
    more = false,
    loading = false,
    revision = 0,
    searchVersion = 0;
  let match = 0,
    total = 0,
    query = args.q || "";
  const own = state.combined
    ? accountSnapshots().flatMap((s) => [s.account, s.name])
    : [snapshot().account, snapshot().name];
  function messageOrigin(m) {
    if (state.combined) return olderExport(m);
    return m.snapshot !== snapshot().id ? "Earlier export" : "";
  }
  function message(m, prior, jump) {
    const mine = own.filter(Boolean).includes(m.title);
    const origin = messageOrigin(m);
    const divider = !prior || date(prior.stamp) !== date(m.stamp);
    const grouped =
      !divider &&
      prior.title === m.title &&
      m.stamp - prior.stamp < 300000 &&
      origin === messageOrigin(prior);
    return (
      (divider ? `<div class="divider">${date(m.stamp)}</div>` : "") +
      `<div class="message ${grouped ? "grouped" : ""} ${mine ? "mine" : ""} ${m.id === +jump ? "target" : ""}" id="m${m.id}" title="${time(m.stamp)}"><small>${esc(m.title)} · ${time(m.stamp)}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</small>
 ${m.media.map((a, i) => (a.type === "image" ? `<button data-open="${m.id}" data-slide="${i}" aria-label="Open photo">${asset(a)}</button>` : asset(a))).join("")}
 ${m.body || m.links.length || !m.media.length ? `<div class="bubble">${highlight(m.body || (!m.links.length ? "No content in export" : ""), query)}${links(m)}</div>` : ""}
 ${m.reactions?.length ? `<div class="reactions">${m.reactions.map((r) => `<span title="${esc(r.actor)}" aria-label="${esc(r.actor)} reacted ${esc(r.emoji)}">${esc(r.emoji || "♡")}</span>`).join("")}</div>` : ""}</div>`
    );
  }
  function renderBatch(rows, prior, jump) {
    return rows
      .map((m, i) => message(m, i ? rows[i - 1] : prior, jump))
      .join("");
  }
  function scrollState() {
    const bottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight;
    newest.hidden = !info.hidden || (!offset && bottom < 400);
    if (loading || !stream.isConnected || !info.hidden) return;
    if (more && stream.scrollTop < 240) extend(true).catch(fail);
    else if (offset && bottom < 240) extend(false).catch(fail);
  }
  async function extend(older) {
    loading = true;
    const token = revision;
    const limit = older ? 60 : Math.min(offset, 60);
    const start = older ? offset + visible.length : offset - limit;
    const data = await api("items", { ...base, offset: start, limit }).catch(
      (error) => {
        if (token === revision) loading = false;
        throw error;
      },
    );
    if (!stream.isConnected || token !== revision) return;
    const rows = data.items.reverse();
    const anchor = stream.querySelector(
      older ? ".message" : ".message:last-of-type",
    );
    const before = anchor?.getBoundingClientRect().top;
    if (older) {
      const first = visible[0],
        last = rows.at(-1);
      if (first && last && date(first.stamp) === date(last.stamp))
        stream.querySelector(".divider")?.remove();
      stream.insertAdjacentHTML("afterbegin", renderBatch(rows, null, 0));
      visible.unshift(...rows);
      more = data.more;
    } else {
      stream.insertAdjacentHTML(
        "beforeend",
        renderBatch(rows, visible.at(-1), 0),
      );
      visible.push(...rows);
      offset = start;
    }
    while (visible.length > 300) {
      const removed = older ? visible.pop() : visible.shift();
      const el = stream.querySelector("#m" + removed.id);
      if (el.previousElementSibling?.classList.contains("divider"))
        el.previousElementSibling.remove();
      el.remove();
      if (older) offset++;
      else more = true;
    }
    if (
      !stream.firstElementChild?.classList.contains("divider") &&
      visible.length
    ) {
      stream.insertAdjacentHTML(
        "afterbegin",
        `<div class="divider">${date(visible[0].stamp)}</div>`,
      );
    }
    if (anchor?.isConnected)
      stream.scrollTop += anchor.getBoundingClientRect().top - before;
    if (info.hidden) bindViewer(visible, stream);
    loading = false;
    if (rows.length) requestAnimationFrame(scrollState);
  }
  function center(target) {
    const focus = target.querySelector("mark") || target;
    stream.scrollTop +=
      focus.getBoundingClientRect().top -
      stream.getBoundingClientRect().top +
      (focus.offsetHeight - stream.clientHeight) / 2;
  }
  function read(jump, data) {
    revision++;
    loading = false;
    offset = data.offset;
    more = data.more;
    visible = data.items.reverse();
    stream.innerHTML = renderBatch(visible, null, jump) || empty("No messages");
    bindViewer(visible, stream);
    const target = stream.querySelector(".target");
    if (target) center(target);
    else stream.scrollTop = stream.scrollHeight;
    requestAnimationFrame(scrollState);
  }
  newest.onclick = async () => {
    const data = await api("items", base).catch(fail);
    if (data && stream.isConnected) {
      clearSearch();
      form.hidden = true;
      read(0, data);
    }
  };
  stream.onscroll = scrollState;
  function clearSearch() {
    searchVersion++;
    input.value = query = "";
    match = total = 0;
    $("#matches").textContent = "";
    $("#prev-hit").disabled = $("#next-hit").disabled = true;
    stream
      .querySelectorAll("mark")
      .forEach((el) => el.replaceWith(el.textContent));
    stream.querySelector(".target")?.classList.remove("target");
  }
  function closeSearch() {
    clearSearch();
    form.hidden = true;
    $("#lookup").focus();
  }
  $("#lookup").onclick = () => {
    if (!form.hidden) return closeSearch();
    form.hidden = false;
    input.value = query;
    input.focus();
    if (query) look(query).catch(fail);
  };
  $("#close-find").onclick = closeSearch;
  async function look(q, index = 0) {
    const version = ++searchVersion;
    if (!q) return clearSearch();
    const hits = await api("items", {
      ...base,
      q,
      offset: index,
      limit: 1,
      summary: 1,
      body_only: 1,
    });
    if (
      version !== searchVersion ||
      !stream.isConnected ||
      form.hidden ||
      input.value.trim() !== q
    )
      return;
    const id = hits.items[0]?.id;
    total = hits.total;
    match = index;
    $("#matches").textContent = total
      ? num(index + 1) + " / " + num(total)
      : "No matches";
    $("#prev-hit").disabled = index + 1 >= total;
    $("#next-hit").disabled = index === 0;
    if (!id) {
      query = "";
      stream
        .querySelectorAll("mark")
        .forEach((el) => el.replaceWith(el.textContent));
      stream.querySelector(".target")?.classList.remove("target");
      return;
    }
    const target = stream.querySelector("#m" + id);
    if (target) {
      if (query !== q) {
        query = q;
        for (const row of visible) {
          const bubble = stream.querySelector("#m" + row.id + " .bubble");
          if (bubble && row.body)
            bubble.innerHTML = highlight(row.body, q) + links(row);
        }
      }
      stream.querySelector(".target")?.classList.remove("target");
      target.classList.add("target");
      center(target);
      return;
    }
    const data = await api("items", { ...base, jump: id });
    if (
      version !== searchVersion ||
      !stream.isConnected ||
      form.hidden ||
      input.value.trim() !== q
    )
      return;
    query = q;
    read(id, data);
  }
  delayed(input, look);
  $("#prev-hit").onclick = () => {
    if (match + 1 < total) look(input.value.trim(), match + 1).catch(fail);
  };
  $("#next-hit").onclick = () => {
    if (match) look(input.value.trim(), match - 1).catch(fail);
  };
  form.onkeydown = (e) => {
    if (e.key === "Escape") closeSearch();
    if (
      e.target === input &&
      e.key === "Enter" &&
      query === input.value.trim() &&
      total
    ) {
      e.preventDefault();
      look(query, (match + (e.shiftKey ? -1 : 1) + total) % total).catch(fail);
    }
  };
  read(args.jump, initial);
}
