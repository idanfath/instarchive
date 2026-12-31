import { $, asset, date, esc, icon, label, olderExport, page, time } from "./ui.js";

const viewer = $("#viewer");
let records = [],
  index = 0,
  slide = 0;
let clock;
function paint() {
  clearInterval(clock);
  const row = records[index],
    a = row.media[slide];
  const story = row.section === "Gallery" && row.kind === "stories";
  const origin = olderExport(row);
  viewer.innerHTML = `<div class="lightbox">
  ${story ? '<progress id="story-progress" max="1" value="0" aria-label="Story progress"></progress>' : ""}
 <div class="lightbar"><span>${date(row.stamp)} · ${time(row.stamp)}${origin ? ` · <span class="origin">${esc(origin)}</span>` : ""}</span><span>${story ? '<button id="playback" aria-label="Pause story"></button>' : ""}<button id="metadata" aria-label="Media details" aria-expanded="false">${icon("info")}</button>${a?.id ? `<a href="/original/${a.id}" aria-label="Download original" download>${icon("download")}</a>` : ""}<button aria-label="Close viewer" data-action="close">${icon("x", 25)}</button></span></div>
 <div class="stage"><button aria-label="Previous" data-action="prev" ${!index && !slide ? "disabled" : ""}>${icon("chevron-left", 28)}</button>
 <div class="frame">${asset(a)}</div>
 <button aria-label="Next" data-action="next" ${index === records.length - 1 && slide === row.media.length - 1 ? "disabled" : ""}>${icon("chevron-right", 28)}</button></div>
 <footer><div id="properties" hidden></div>${row.media.length > 1 ? `<b>${slide + 1} / ${row.media.length}</b> ` : ""}${esc([row.title, row.body].filter(Boolean).join(" · "))}</footer></div>`;
  const media = viewer.querySelector(".frame img,.frame video,.frame audio");
  const details = $("#properties");
  function describe() {
    const width = media?.naturalWidth || media?.videoWidth,
      height = media?.naturalHeight || media?.videoHeight;
    details.textContent = [
      label(row.kind),
      a?.ext?.replace(".", "").toUpperCase(),
      width && height ? width + " × " + height : null,
      Number.isFinite(media?.duration)
        ? Math.round(media.duration) + " s"
        : null,
      date(row.stamp),
      time(row.stamp),
      origin || null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  $("#metadata").onclick = (e) => {
    describe();
    details.hidden = !details.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!details.hidden));
  };
  if (!media) return;
  media.onload = media.onloadedmetadata = describe;
  if (!story) return;
  const toggle = $("#playback"),
    bar = $("#story-progress");
  const timed = media.matches("video,audio");
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
    elapsed = 0,
    last = performance.now();
  function display(value) {
    paused = value;
    toggle.innerHTML = icon(value ? "play" : "pause", 19);
    toggle.setAttribute("aria-label", value ? "Play story" : "Pause story");
  }
  function play(value) {
    display(!value);
    if (timed) {
      if (value) media.play().catch(() => display(true));
      else media.pause();
    }
  }
  function advance() {
    if (!media.isConnected || !viewer.open) return;
    if (viewer.querySelector('[data-action="next"]').disabled) viewer.close();
    else move(1);
  }
  toggle.onclick = () => play(paused);
  if (timed) {
    media.muted = true;
    media.onplay = () => display(false);
    media.onpause = () => display(true);
    media.onended = advance;
  } else media.onclick = () => play(paused);
  play(!paused);
  clock = setInterval(() => {
    const now = performance.now();
    if (!media.isConnected) {
      clearInterval(clock);
      return;
    }
    if (document.hidden && !paused) play(false);
    if (!paused) {
      if (timed) bar.value = media.currentTime / media.duration || 0;
      else if (media.naturalWidth) {
        elapsed += now - last;
        bar.value = elapsed / 5500;
        if (bar.value >= 1) advance();
      }
    }
    last = now;
  }, 60);
}
function move(dir) {
  const next = slide + dir;
  if (next >= 0 && next < records[index].media.length) slide = next;
  else if (records[index + dir]) {
    index += dir;
    slide = dir > 0 ? 0 : records[index].media.length - 1;
  } else return;
  paint();
}
viewer.onclick = (e) => {
  const action = e.target.closest("button")?.dataset.action;
  if (action === "close") viewer.close();
  if (action === "next" || action === "prev") move(action === "next" ? 1 : -1);
};
viewer.onkeydown = (e) => {
  if (e.target.matches("video,audio")) return;
  if (e.key === "ArrowRight") move(1);
  if (e.key === "ArrowLeft") move(-1);
};
viewer.onclose = () => {
  clearInterval(clock);
  viewer.replaceChildren();
};
export function bindViewer(rows, root = page) {
  const available = rows.filter((r) => r.media.length);
  root.querySelectorAll("[data-open]").forEach(
    (b) =>
      (b.onclick = () => {
        records = available;
        index = records.findIndex((r) => r.id === +b.dataset.open);
        slide = Number(b.dataset.slide || 0);
        paint();
        viewer.showModal();
      }),
  );
}
document.addEventListener(
  "error",
  (e) => {
    if (e.target.matches?.("img,video,audio"))
      e.target.replaceWith(
        Object.assign(document.createElement("span"), {
          className: "unavailable",
          textContent: "Preview unavailable",
        }),
      );
  },
  true,
);
