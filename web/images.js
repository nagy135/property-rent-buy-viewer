const thumbnails = JSON.parse($("#thumbnails").textContent);
const originals = new Map(
  homes.flatMap((o) => o.photos.map((p) => [p.file, p.original])),
);
const imgUrl = (p) => photos[p.file] || p.original;
function photoTag(photo, alt = "", thumb = false) {
  return (
    '<img decoding="async" data-file="' +
    esc(photo.file) +
    '"' +
    (thumb ? " data-thumb" : "") +
    ' alt="' +
    esc(alt) +
    '">'
  );
}
// The public host serves the separate purchase directory with no-store.
// Keep only content-hashed, same-origin files the visitor has actually viewed.
const imageCache =
  buying &&
  location.protocol === "https:" &&
  window.isSecureContext &&
  "caches" in window
    ? caches.open(storage + "-images-v1").catch(() => null)
    : null;
const pendingImages = new Map();
async function localAsset(src) {
  const cache = await imageCache;
  if (!cache) return null;
  if (!pendingImages.has(src)) {
    const read = async () => {
      let response = await cache.match(src);
      if (!response) {
        response = await fetch(src);
        if (
          !response.ok ||
          !response.headers.get("content-type")?.startsWith("image/")
        )
          throw Error("Missing image");
        cache.put(src, response.clone()).catch(() => {});
      }
      return response.blob();
    };
    pendingImages.set(
      src,
      read().finally(() => pendingImages.delete(src)),
    );
  }
  return pendingImages.get(src);
}
function loadPhoto(img) {
  if (img.dataset.started) return;
  const file = img.dataset.file;
  const sources = [
    ...new Set(
      [
        img.hasAttribute("data-thumb") && thumbnails[file],
        photos[file],
        originals.get(file),
      ].filter(Boolean),
    ),
  ];
  async function attempt() {
    if (!img.isConnected || img.closest("dialog:not([open])")) {
      delete img.dataset.started;
      return;
    }
    img.dataset.started = "1";
    if (!sources.length) {
      img.onerror = null;
      img.removeAttribute("src");
      img.alt = "Photo unavailable";
      img.classList.add("unavailable");
      return;
    }
    const src = sources.shift();
    const cached =
      imageCache &&
      /^[a-z][a-z0-9-]*-images\/[a-f0-9]{64}\.(webp|jpg)$/.test(src);
    const blob = cached ? await localAsset(src).catch(() => null) : null;
    if (!img.isConnected || img.closest("dialog:not([open])")) {
      delete img.dataset.started;
      return;
    }
    const address = blob ? URL.createObjectURL(blob) : src;
    img.dataset.source = new URL(src, document.baseURI).href;
    const release = () => {
      if (blob) URL.revokeObjectURL(address);
    };
    img.addEventListener("load", release, { once: true });
    img.onerror = () => {
      release();
      attempt();
    };
    img.src = address;
  }
  attempt();
}
function lazyPhotos(margin = "0px") {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (
          !isIntersecting ||
          !target.isConnected ||
          target.closest("dialog:not([open])")
        )
          continue;
        observer.unobserve(target);
        loadPhoto(target);
      }
    },
    { rootMargin: margin },
  );
  return observer;
}
const cardPhotos = lazyPhotos("240px 0px"),
  detailThumbs = lazyPhotos(),
  mapThumbs = lazyPhotos(),
  roomThumbs = lazyPhotos();
function watchPhotos(observer, container) {
  observer.disconnect();
  container
    .querySelectorAll("img[data-file]")
    .forEach((img) => observer.observe(img));
}
function showGalleryPhoto(gallery) {
  const img = gallery.querySelector(".view img");
  if (!img) return;
  if (gallery.closest("#cards")) cardPhotos.observe(img);
  else requestAnimationFrame(() => loadPhoto(img));
}
