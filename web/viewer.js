const viewer = $("#viewer"),
  viewerStage = $("#viewerStage"),
  fullScreen = $("#fullScreen");
const prevOffer = $("#prevOffer"),
  nextOffer = $("#nextOffer");
let viewerList = [],
  offerIndex = 0;
fullScreen.innerHTML = icon("expand") + "Full screen";
$("#exitViewer").innerHTML = icon("collapse") + "<span>Back to list</span>";
prevOffer.innerHTML = nextOffer.innerHTML = icon("down");
function restoreCopyDock() {
  (viewer.open ? $("#viewerActions") : document.body).append(dock);
}
function updateViewerList(list) {
  const current = viewerList[offerIndex];
  viewerList = list;
  fullScreen.disabled = !list.length;
  if (!viewer.open) {
    offerIndex = 0;
    return;
  }
  // Favourites can be removed in the viewer, in Details, or in a second tab.
  if (!list.length) {
    viewer.close();
    return;
  }
  const retained = list.indexOf(current);
  showOffer(retained < 0 ? Math.min(offerIndex, list.length - 1) : retained);
}
function showOffer(index) {
  if (index < 0 || index >= viewerList.length) return;
  offerIndex = index;
  const home = viewerList[index];
  viewerStage.innerHTML = card(home);
  showGalleryPhoto(viewerStage.querySelector(".gallery"));
  const star = viewerStage.querySelector(".save");
  star.setAttribute("aria-keyshortcuts", "S");
  star.title = "Star / unstar (S)";
  $("#offerPosition").innerHTML =
    "<span>Apartment </span>" + (index + 1) + " / " + viewerList.length;
  prevOffer.disabled = index === 0;
  nextOffer.disabled = index === viewerList.length - 1;
}
function stepViewer(direction) {
  const home = viewerList[offerIndex];
  if (!home) return;
  if (direction === "up" || direction === "down")
    showOffer(offerIndex + (direction === "down" ? 1 : -1));
  else change(home, (idx[home.id] || 0) + (direction === "right" ? 1 : -1));
}
prevOffer.onclick = () => stepViewer("up");
nextOffer.onclick = () => stepViewer("down");
fullScreen.onclick = () => {
  if (!viewerList.length) return;
  showOffer(offerIndex);
  viewer.showModal();
  restoreCopyDock();
};
$("#exitViewer").onclick = () => viewer.close();
viewer.addEventListener("close", () => {
  if (viewer.open) return;
  viewerStage.replaceChildren();
  if (!modal.open) restoreCopyDock();
});
function viewerActive() {
  return viewer.open && !document.querySelector("dialog[open]:not(#viewer)");
}
document.addEventListener("keydown", (e) => {
  if (
    !viewerActive() ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.isComposing ||
    e.defaultPrevented
  )
    return;
  if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    if (!e.repeat) toggleFavourite(viewerList[offerIndex].id);
    return;
  }
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  stepViewer(e.key.slice(5).toLowerCase());
});
// A trackpad can send a long tail of wheel events for a single swipe.
let wheelTime = -Infinity,
  wheelDelta = 0,
  wheelUsed = false;
viewer.addEventListener(
  "wheel",
  (e) => {
    if (!viewerActive() || e.ctrlKey) return;
    e.preventDefault();
    if (!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const now = performance.now(),
      delta =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewer.clientHeight : 1);
    if (now - wheelTime > 155 || Math.sign(wheelDelta) !== Math.sign(delta)) {
      wheelDelta = 0;
      wheelUsed = false;
    }
    wheelTime = now;
    wheelDelta += delta;
    if (wheelUsed || Math.abs(wheelDelta) < 20) return;
    wheelUsed = true;
    stepViewer(delta > 0 ? "down" : "up");
  },
  { passive: false },
);
let swipe;
viewer.addEventListener(
  "touchstart",
  (e) => {
    swipe = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true },
);
viewer.addEventListener("touchcancel", () => {
  swipe = null;
});
viewer.addEventListener(
  "touchend",
  (e) => {
    if (!swipe || !viewerActive()) return;
    const dx = e.changedTouches[0].clientX - swipe.clientX,
      dy = e.changedTouches[0].clientY - swipe.clientY;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 42) return;
    if (e.cancelable) e.preventDefault();
    stepViewer(
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0
          ? "right"
          : "left"
        : dy < 0
          ? "down"
          : "up",
    );
  },
  { passive: false },
);
