import {
  api,
  esc,
  icon,
  link,
  pager,
  empty,
  bindViewer,
  options,
  label,
  num,
  state,
  rowHTML,
} from "./ui.js";

export function cached(key) {
  const cache = (state.views ??= new Map());
  if (!cache.has(key))
    return api(key).then((result) => {
      cache.set(key, result);
      return result;
    });
  return cache.get(key);
}
export const href = (route, params) => esc(link(route, params));
export const title = (symbol, text) =>
  `<h2>${icon(symbol, 20)}${esc(text)}</h2>`;
export function showRows(el, data, route, args, render = rowHTML) {
  el.innerHTML = data.items.length
    ? data.items.map(render).join("") + pager(data)
    : empty("No matching records", "Try a different filter or search.");
  bindViewer(data.items);
  el.querySelectorAll("[data-offset]").forEach(
    (b) =>
      (b.onclick = () =>
        (location.hash = link(route, { ...args, offset: b.dataset.offset }))),
  );
}
export function controls(el, route, args, groups, placeholder) {
  if (!el.querySelector("form")) {
    el.innerHTML = `<form class="browse"><label class="find">${icon("search", 17)}<input type="search" placeholder="${placeholder}" aria-label="${placeholder}"></label><select aria-label="Category"><button type="button"><selectedcontent></selectedcontent></button></select><button class="primary">Search</button></form>`;
  }
  const form = el.querySelector("form");
  const input = form.querySelector("input"),
    select = form.querySelector("select");
  select.innerHTML = options(
    groups.map(([k, t, , n]) => [
      k,
      (t || label(k)) + (n != null ? " (" + num(n) + ")" : ""),
    ]),
    args.kind,
  );
  if (document.activeElement !== input) input.value = args.q || "";
  function submit() {
    const updated = { ...args, kind: select.value, q: input.value.trim() };
    if (args.kind !== select.value) {
      delete updated.creator;
      delete updated.field;
      delete updated.rank;
      if (route === "Connections") delete updated.year;
    }
    location.hash = link(route, updated);
  }
  select.onchange = submit;
  form.onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
}
export function byKind(section) {
  return state.counts
    .filter((g) => g.section === section)
    .map((g) => [g.kind, label(g.kind), null, g.total]);
}
