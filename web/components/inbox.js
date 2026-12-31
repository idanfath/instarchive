import { $, api, avatar, date, empty, esc, fail, icon, num, older, page, state } from "./ui.js";
import { delayed, matches } from "./search.js";

export function markActive() {
  const thread = $(".inbox").dataset.current;
  $(".chat.active")?.classList.remove("active");
  if (thread)
    page
      .querySelector(`.chat[data-thread="${CSS.escape(thread)}"]`)
      ?.classList.add("active");
}
export function mountInbox(chats, merge, address) {
  page.innerHTML = `<section class="inbox"><div class="chats">
 <div class="chattools">
 <label class="find">${icon("search", 16)}<input type="search" placeholder="Chats and messages" aria-label="Find a chat" id="filter"></label>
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
