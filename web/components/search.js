import { date, esc, fail } from "./ui.js";
import { href } from "./explore.js";

export function highlight(text, q) {
  if (!q) return esc(text);
  const words = q.match(/[\p{L}\p{N}]+/gu);
  if (!words)
    return String(text)
      .split(q)
      .map(esc)
      .join("<mark>" + esc(q) + "</mark>");
  const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = words
    .slice(0, 24)
    .map(fold)
    .sort((a, b) => b.length - a.length);
  return String(text || "")
    .split(/([\p{L}\p{M}\p{N}]+)/u)
    .map((s, i) => {
      if (i % 2 === 0) return esc(s);
      const value = fold(s);
      const hit = terms.find((t) => value.startsWith(t));
      if (!hit) return esc(s);
      const chars = Array.from(s);
      let end = 0,
        length = 0;
      while (length < hit.length && end < chars.length)
        length += fold(chars[end++]).length;
      return (
        "<mark>" +
        esc(chars.slice(0, end).join("")) +
        "</mark>" +
        esc(chars.slice(end).join(""))
      );
    })
    .join("");
}
export function delayed(input, callback) {
  let timer;
  function run() {
    clearTimeout(timer);
    if (input.isConnected) callback(input.value.trim()).catch(fail);
  }
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 230);
  };
  input.form &&
    (input.form.onsubmit = (e) => {
      e.preventDefault();
      run();
    });
  return run;
}
function snippet(body, q) {
  const term = q.match(/[\p{L}\p{N}]+/u)?.[0] || q;
  const i = body.toLowerCase().indexOf(term.toLowerCase());
  return highlight(
    i > 12 ? "…" + body.slice(i - 10, i + 120) : body.slice(0, 150),
    q,
  );
}
export function matches(rows, q, merge) {
  return rows
    .map(
      (m) =>
        `<a class="hit" href="${href("Messages", { thread: m.thread, jump: m.id, merge, q })}"><b>${esc(m.chat)}</b><small>${date(m.stamp)}</small><span>${snippet(m.body, q)}</span></a>`,
    )
    .join("");
}
