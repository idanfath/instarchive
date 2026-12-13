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
} from "./ui.js";
export async function messages(args) {
  const merge = args.merge || "";
  const chats = await api("chats", { merge });
  const active = chats.find((c) => c.thread === args.thread);
  const thread = active?.thread;
  const address = (args) => esc(link("Messages", { merge, ...args }));
  page.innerHTML = `<section class="inbox ${active ? "reading" : ""}"><div class="chats">
 <div class="chattools">
 <label class="find">${icon("search", 17)}<input type="search" placeholder="Find a chat" aria-label="Find a chat" id="filter"></label>
 <div class="pills"><button id="all" class="on">All ${num(chats.length)}</button><button id="requests">Requests</button></div>
 ${older().length ? `<a class="out" href="${address({ merge: merge ? "" : "1" })}">${merge ? "Show this snapshot only" : "Include earlier messages"}</a>` : ""}
 </div><div id="people"></div></div><div id="thread"></div></section>`;
  let requests = false;
  function list() {
    const term = $("#filter").value.toLowerCase();
    $("#people").innerHTML =
      chats
        .filter(
          (c) =>
            (!requests || c.folder === "message_requests") &&
            (c.name + " " + c.people).toLowerCase().includes(term),
        )
        .map(
          (c) =>
            `<a href="${address({ thread: c.thread })}" class="chat ${thread === c.thread ? "active" : ""}">${avatar(c.name)}<div><strong>${esc(c.name)}</strong><span>${esc(c.body.split("\n")[0] || "Attachment")}</span></div><small>${date(c.stamp, { month: "short", day: "numeric" })}</small></a>`,
        )
        .join("") || empty("No chats found");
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
  if (!active) {
    $("#thread").innerHTML = empty(
      "Your messages",
      "Choose a conversation to read it here.",
      "send",
    );
    return;
  }
  $(".chat.active")?.scrollIntoView({ block: "nearest" });
  $("#thread").innerHTML =
    `<div class="threadtop"><a href="${address({})}" aria-label="Back to conversations">${icon("arrow-left")}</a>${avatar(active.name)}<div><strong>${esc(active.name)}</strong><small>${num(active.total)} messages</small></div><button id="lookup" aria-label="Search conversation">${icon("search")}</button></div>
 <form id="lookupForm" hidden><input type="search" placeholder="Search this conversation" aria-label="Search this conversation"><button>Search</button></form>
 <div id="stream"></div>`;
  $("#lookup").onclick = () => {
    $("#lookupForm").hidden = !$("#lookupForm").hidden;
    if (!$("#lookupForm").hidden) $("#lookupForm input").focus();
  };
  const stream = $("#stream");
  let term = "",
    version = 0;
  async function read(offset = 0, jump = "") {
    const token = ++version;
    const data = await api("items", {
      section: "Messages",
      thread,
      offset,
      jump,
      merge,
      q: term,
    });
    if (token !== version) return;
    let previous = "";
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
          previous = stamp;
          return (
            divider +
            `<div class="message ${mine ? "mine" : ""} ${m.id === +jump ? "target" : ""}" id="m${m.id}"><small>${esc(m.title)} · ${time(m.stamp)}${m.snapshot !== snapshot().id ? " · Earlier export" : ""}</small>
 ${m.media.map((a, i) => (a.type === "image" ? `<button data-open="${m.id}" data-slide="${i}" aria-label="Open photo">${asset(a)}</button>` : asset(a))).join("")}
 ${m.body || m.links.length || !m.media.length ? `<div class="bubble">${esc(m.body || (!m.links.length ? "No content in export" : ""))}${links(m)}</div>` : ""}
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
    bindViewer(data.items);
    if ($(".target")) $(".target").scrollIntoView({ block: "center" });
    else stream.scrollTop = stream.scrollHeight;
  }
  $("#lookupForm").onsubmit = (e) => {
    e.preventDefault();
    term = $("#lookupForm input").value.trim();
    read().catch(fail);
  };
  await read(0, args.jump);
}
