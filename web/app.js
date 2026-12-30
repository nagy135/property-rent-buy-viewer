"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const data = JSON.parse($("#data").textContent),
  photos = JSON.parse($("#photos").textContent);
const homes = data.offers,
  byId = new Map(homes.map((o) => [o.id, o]));
const { brand, storage } = data.viewer,
  buying = data.viewer.mode === "buy";
const slug = document.documentElement.dataset.slug;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const eur = (v) =>
  "€" +
  v.toLocaleString("en-GB", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
const date = (v) =>
  new Date(v + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const icons = {
  news: "M5 5h16v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9h3v8M6 9V5m3 4h4v4H9zM16 9h2m-2 4h2m-9 3.5h9",
  alert: "M12 3 2 21h20L12 3ZM12 10v4m0 3v.2",
  hidePlan: "M5 5l14 14m-11 0h11V8",
  plan: "M3 3h18v18H3zM3 12h5m4 0h9M12 3v5m0 4v9M16 12v4m0 3v2M6 3v2m3-2v2M3 17h2",
  cooker:
    "M4 5h16v16H4zM7 3h2m6 0h2M4 10h16M8 14h8v4H8zM8 7.5h.3M12 7.5h.3M16 7.5h.3",
  noCooker: "M4 5v16h16M8 5h12v12M4 10h6m5 0h5M8 14h5l3 3v1H8zM2 2l20 20",
  unknown:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3",
  share: "M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3",
  star: "M12 2.2l3.03 6.14 6.78.99-4.91 4.78 1.16 6.75L12 17.67l-6.06 3.19 1.16-6.75-4.91-4.78 6.78-.99Z",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  down: "m6 9 6 6 6-6",
  prev: "m15 6-6 6 6 6",
  next: "m9 6 6 6-6 6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  out: "M6 18 18 6M6 6h12v12",
  rooms: "M3 21h18M5 21V4h10v17M15 8h4v13M12 12v2",
  size: "M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7M7 17 17 7m-5 0h5v5M7 12v5h5",
  floor: "M2 20h5v-5h5v-5h5V5h5M3 10l6-6M3 4h6v6",
  camera: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  calendar: "M3 5h18v16H3ZM7 3v4M17 3v4M3 10h18M7 15l3 3 6-5",
  sort: "M7 20V4L3 8M7 4l4 4m6-4v16l4-4m-4 4-4-4",
  euro: "M19 6a8 9 0 1 0 0 12M3 10h12M3 14h10",
  filter:
    "M3 6h5m5 0h8M3 18h10m5 0h3M3 12h1m5 0h12M8 4h5v4H8ZM4 10h5v4H4ZM13 16h5v4h-5Z",
  close: "m5 5 14 14M19 5 5 19",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
};
const icon = (k) =>
  '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
const use = (id, x, y, s) =>
  '<use href="#' +
  id +
  '" transform="translate(' +
  x +
  " " +
  y +
  ") scale(" +
  s +
  ')"/>';
$("#village").innerHTML =
  Array.from({ length: 42 }, (_, i) =>
    use(
      "tree",
      247 + i * 11,
      186 + Math.sin(i * 0.45) * 10,
      0.44 + ((i * 31) % 12) * 0.053,
    ),
  ).join("") +
  use("home", 380, 184, 0.68) +
  use("home", 415, 177, 0.58) +
  use("tower", 516, 171, 1.12) +
  use("home", 530, 178, 1.3) +
  use("tower", 569, 166, 0.83) +
  use("home", 612, 181, 0.74) +
  [324, 365, 393, 443, 471, 508, 550, 598, 636]
    .map((x, i) => use("home", x, 204 - ((i * 7) % 16), 0.69 + (i % 3) * 0.14))
    .join("") +
  [302, 314, 372, 422, 427, 486, 594, 632, 650, 668, 682, 693]
    .map((x, i) =>
      use(
        "tree",
        x,
        206 - (i % 5) * 4,
        0.62 + ((i * 11) % 9) * 0.12 + (i > 7 ? 0.7 : 0),
      ),
    )
    .join("");
$("#date").innerHTML = icon("clock") + "Checked " + date(data.checked);
$("#stamp").textContent = "Listing snapshot · " + date(data.checked);
$("#route").innerHTML = data.route.map(esc).join(" <span>→</span> ");
if (data.railNotice && data.railNotice.until >= data.checked) {
  const notice = $("#railNotice");
  notice.hidden = false;
  notice.innerHTML =
    esc(data.railNotice.text) +
    ' <a href="' +
    esc(data.railNotice.source) +
    '" target="_blank" rel="noopener noreferrer">DB works schedule ↗</a>';
}
const fresh = homes.filter((o) => o.group === "new");
const isAddition = (o) =>
  (data.newsVersions ?? [data.roundStartVersion ?? data.version]).includes(
    o.addedVersion,
  );
const latestBadge =
  '<span class="latest" aria-label="Recent addition">' +
  icon("news") +
  "New</span>";
let saved = new Set(),
  onlySaved = false,
  centre = false,
  idx = {},
  modal = $("#modal"),
  selected,
  collection = "new";
/*MODE*/
$("#collections").innerHTML = Object.entries({
  new: data.groups.new,
  latest: "New",
  ...data.groups,
})
  .map(
    ([id, label]) =>
      '<button data-group="' +
      id +
      '" aria-controls="cards mapBlock">' +
      (id === "latest" ? icon("news") : "") +
      esc(label) +
      " <b>" +
      homes.filter((o) => inCollection(o, id)).length +
      "</b></button>",
  )
  .join("");
$("#collections").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  collection = button.dataset.group;
  if (
    (data.towns.includes($("#town").value) &&
      !homes.some((o) => inCollection(o) && o.town === $("#town").value)) ||
    collection === "archive" ||
    (collection === "previous" && ["today", "added"].includes($("#town").value))
  )
    $("#town").value = "";
  if (
    $("#town").value === "added" &&
    (collection === "previous" ||
      !homes.some((o) => inCollection(o) && isAddition(o)))
  )
    $("#town").value = "";
  onlySaved = false;
  render();
};
const storageKey = storage + "-saved-v1";
const columnKey = storage + "-columns-v1";
const wide = matchMedia("(min-width:1091px)"),
  medium = matchMedia("(min-width:661px)");
let preferredColumns = 3;
try {
  const previous = Number(localStorage.getItem(columnKey));
  if ([1, 2, 3].includes(previous)) preferredColumns = previous;
} catch {}
function updateColumns() {
  const capacity = wide.matches ? 3 : medium.matches ? 2 : 1;
  const count = Math.min(capacity, preferredColumns);
  $("#cards").dataset.columns = count;
  $("#columns").hidden = capacity === 1;
  for (const button of all("#columns button")) {
    button.hidden = Number(button.dataset.count) > capacity;
    button.setAttribute("aria-pressed", Number(button.dataset.count) === count);
  }
}
$("#columns").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  preferredColumns = Number(button.dataset.count);
  try {
    localStorage.setItem(columnKey, String(preferredColumns));
  } catch {}
  updateColumns();
});
for (const query of [wide, medium])
  query.addEventListener("change", updateColumns);
updateColumns();
// Keep the full set across releases. Only current offers count toward the list and export.
let remembered = new Set(),
  storageFailed = false,
  warningTimer;
function readFavourites() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(ids)) remembered = new Set(ids.map(String));
  } catch {
    /* The current tab still works without browser storage. */
  }
}
function currentFavourites() {
  return new Set([...remembered].filter((id) => byId.has(id)));
}
readFavourites();
saved = currentFavourites();
function refreshStars() {
  saved = currentFavourites();
  if (onlySaved) render();
  else updateSaved();
  for (const button of all(".gallery .save")) {
    const home = byId.get(button.closest(".gallery").dataset.home);
    const active = saved.has(home.id);
    button.setAttribute("aria-pressed", active);
    button.setAttribute(
      "aria-label",
      (active ? "Unsave " : "Save ") + home.title,
    );
  }
}
function toggleFavourite(id) {
  const remove = saved.has(id);
  if (!storageFailed) readFavourites();
  if (remove) remembered.delete(id);
  else remembered.add(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...remembered]));
    storageFailed = false;
  } catch {
    storageFailed = true;
    $("#storageWarning").hidden = false;
    clearTimeout(warningTimer);
    warningTimer = setTimeout(() => {
      $("#storageWarning").hidden = true;
      dock.hidden = !saved.size;
    }, 6000);
  }
  refreshStars();
}
window.addEventListener("storage", (event) => {
  if ((event.key === storageKey || event.key === null) && !storageFailed) {
    readFavourites();
    refreshStars();
  }
});
function selector(id, ico, title, options) {
  return (
    '<div class="' +
    (id === "order" ? "sort" : "filter") +
    '">' +
    icon(ico) +
    "<span>" +
    esc(options[0][1]) +
    "</span>" +
    icon("down") +
    '<select aria-label="' +
    title +
    '" id="' +
    id +
    '">' +
    options
      .map(([k, v]) => '<option value="' + esc(k) + '">' + esc(v) + "</option>")
      .join("") +
    "</select></div>"
  );
}
$("#filters").innerHTML =
  selector("town", "pin", "Town", [
    ["", "All towns"],
    ["today", "Latest batch"],
    ["added", "Recent additions"],
    ["main", "Rail towns"],
    ...data.towns.map((t) => [t, t]),
  ]) +
  budgetFilter() +
  selector("rooms", "rooms", "Minimum rooms", [
    ["", "Any rooms"],
    ...(buying ? [2, 3, 4] : [3, 4]).map((v) => [v, v + "+ rooms"]),
  ]) +
  selector("area", "size", "Minimum area", [
    ["", "Any size"],
    ...[...(buying ? [40, 50, 60] : []), 70, 75, 80, 90, 100].map((v) => [
      v,
      v + "+ m²",
    ]),
  ]) +
  selector("feature", "filter", "Feature", [
    ["", "Features"],
    ...(buying
      ? [
          ["eventual", "Future handover"],
          ["unknown", "Check possession"],
        ]
      : []),
    ["Balcony", "Balcony"],
    ["Kitchen", "Fitted kitchen"],
    ["anyKitchen", "Kitchen available"],
    ["Terrace", "Terrace"],
    ["Garden", "Garden"],
    ...(buying
      ? [
          ["Lift", "Lift"],
          ["Cellar", "Cellar"],
        ]
      : [["Pets", "Pets welcome"]]),
    ["Parking", "Parking"],
  ]) +
  '<div class="filterToggles"><button id="favouritesOnly" class="btn" aria-label="Favourites only" title="Favourites only" aria-controls="cards mapBlock" aria-pressed="false">' +
  icon("star") +
  "</button>" +
  '<button id="centre" aria-pressed="false" class="toggle" title="The ad describes a central location or a short walk to the old town."><span class="switch"></span>Central only</button></div>';
$("#sort").innerHTML = selector("order", "sort", "Sort listings", [
  ["best", "Best match"],
  ...(data.worthMethod ? [["worth", "Highest worth"]] : []),
  ["low", "Lowest price"],
  ["high", "Highest price"],
  ...(buying ? [["unit", "Lowest €/m²"]] : []),
  ["large", "Largest area"],
  ["rooms", "Most rooms"],
  ["route", "By town"],
]);
function saveBtn(o) {
  return (
    '<button class="save" aria-label="' +
    (saved.has(o.id) ? "Unsave" : "Save") +
    " " +
    esc(o.title) +
    '" aria-pressed="' +
    saved.has(o.id) +
    '" data-action="save">' +
    icon("star") +
    "</button>"
  );
}
/*IMAGES_JS*/
function gallery(o, large = false) {
  if (!o.photos.length) {
    const caption =
      '<span class="noPhoto">' +
      icon("camera") +
      "<b>No photos in the ad</b><small>" +
      (large
        ? "Ask for interior photos before visiting"
        : "See details and costs") +
      "</small></span>";
    return (
      '<div class="gallery" data-home="' +
      o.id +
      '">' +
      (large
        ? caption
        : '<button class="view" data-action="detail">' +
          caption +
          '</button><span class="pill">' +
          (isAddition(o) ? latestBadge : "") +
          esc(o.station) +
          "</span>") +
      saveBtn(o) +
      "</div>"
    );
  }
  const n = idx[o.id] || 0;
  return (
    '<div class="gallery" data-home="' +
    o.id +
    '"><button class="view" aria-label="' +
    (large ? "Toggle large photo" : "View photos and details") +
    '" data-action="' +
    (large ? "zoom" : "detail") +
    '">' +
    photoTag(o.photos[n], o.title + " · " + (n + 1)) +
    "</button>" +
    (large
      ? ""
      : '<span class="pill ' +
        (o.onRoute ? "" : "near") +
        '">' +
        (isAddition(o) ? latestBadge : "") +
        (o.nearby
          ? "Near " + esc(o.station)
          : o.onRoute
            ? o.region === "west"
              ? "West · " + esc(o.station)
              : "Rail town"
            : o.locationType === "Outlying village"
              ? "Outside rail area"
              : "Bus via " + esc(o.station)) +
        (o.locationType === "Central" && o.region !== "west"
          ? " · Central"
          : "") +
        "</span>") +
    saveBtn(o) +
    (o.photos.length > 1
      ? ["prev", "next"]
          .map(
            (k) =>
              '<button class="arr ' +
              k +
              '" data-action="' +
              k +
              '" aria-label="' +
              (k === "prev" ? "Previous" : "Next") +
              ' photo">' +
              icon(k) +
              "</button>",
          )
          .join("")
      : "") +
    '<span class="count">' +
    icon("camera") +
    "<span>" +
    (n + 1) +
    " / " +
    o.photos.length +
    "</span></span>" +
    cameraInset(o, o.photos[n]) +
    "</div>"
  );
}
const worthDialog = $("#worthDialog"),
  closeWorth = worthDialog.querySelector("button");
$("#worthHelp").hidden = !data.worthMethod;
$("#worthMethod").textContent = data.worthMethod || "";
closeWorth.innerHTML = icon("close");
closeWorth.onclick = () => worthDialog.close();
function dismissWorthTip(button) {
  const tip = button.querySelector(".worthTip");
  tip.hidden = true;
  button.addEventListener("pointerleave", () => (tip.hidden = false), {
    once: true,
  });
}
function showWorth(o) {
  $("#worthHeading").textContent = "Worth " + o.worth.score.toFixed(1) + "/10";
  $("#worthHome").textContent = o.title + " · " + o.town;
  $("#worthReason").textContent = o.worth.reason;
  worthDialog.style.setProperty("--score", o.worth.score * 10 + "%");
  worthDialog.showModal();
  worthDialog.scrollTop = 0;
}
function locationLine(o, full = false) {
  const town = (!full && data.viewer.shortNames?.[o.town]) || o.town;
  const area = o.area === o.town ? "" : o.area;
  const place = full
    ? [o.street, o.postcode + " " + o.town, o.street.includes(area) ? "" : area]
        .filter(Boolean)
        .join(" · ")
    : [town, area].filter(Boolean).join(" · ");
  let label = "Show " + place + " on map",
    text = esc(place);
  if (!full) {
    const { population, asOf } = data.townPopulations[o.town];
    const count = population.toLocaleString("en-GB");
    const info = count + " residents in " + o.town + " as of " + date(asOf);
    text =
      esc(town) +
      ' <span class="population" title="' +
      esc(info) +
      '">(' +
      count +
      ")</span>" +
      (area ? " · " + esc(area) : "");
    label += ". " + info;
  }
  const locationButton =
    '<button class="loc" data-action="location" data-location="' +
    o.id +
    '" title="Show on map" aria-label="' +
    esc(label) +
    '">' +
    icon("pin") +
    "<span>" +
    text +
    "</span></button>";
  if (!o.worth) return locationButton;
  const score = o.worth.score.toFixed(1);
  return `<div class="row placeWorth">${locationButton}
    <button class="worth" data-action="worth" aria-haspopup="dialog"
      aria-label="Worth ${score} out of 10. Show explanation">
      Worth <b>${score}<small>/10</small></b> ${icon("info")}
      <span class="worthTip" aria-hidden="true">${esc(o.worth.reason)}</span>
    </button></div>`;
}
function kitchenLabel(k) {
  switch (k.status) {
    case "included":
      return "Kitchen included";
    case "fitted":
      return k.missing?.length
        ? "Kitchen · no " + k.missing.join(" or ").toLowerCase()
        : k.partial
          ? "Kitchen · units only"
          : k.confirmTerms
            ? "Fitted kitchen · confirm terms"
            : "Fitted kitchen";
    case "monthly":
      return k.inMonthlyTotal
        ? "Kitchen · " + eur(k.price) + "/mo already counted"
        : "Optional kitchen · +" + eur(k.price) + "/mo";
    case "buyout":
      return (
        (k.optional ? "Optional kitchen · " : "Kitchen buyout · ") +
        (k.price == null ? "ask price" : eur(k.price) + " once")
      );
    case "takeover":
      return k.price
        ? (k.optional ? "Optional kitchen bundle · " : "Kitchen bundle · ") +
            eur(k.price)
        : "Kitchen takeover · ask price";
    case "none":
      return "No fitted kitchen";
    default:
      return "Kitchen not specified";
  }
}
function kitchenBadge(k) {
  const symbol =
    {
      none: "noCooker",
      unknown: "unknown",
      buyout: "euro",
      monthly: "euro",
      takeover: "euro",
    }[k.status] || "cooker";
  return (
    '<div class="kitchenRow"><div class="kitchen" data-status="' +
    esc(k.status) +
    '">' +
    icon(symbol) +
    esc(kitchenLabel(k)) +
    "</div></div>"
  );
}
const specs = (o) =>
  '<div class="spec"><span>' +
  icon("rooms") +
  o.rooms +
  (o.rooms === 1 ? " room" : " rooms") +
  "</span><span>" +
  icon("size") +
  o.sqm +
  " m²</span><span>" +
  icon("floor") +
  esc(o.floor) +
  '</span><div class="planRow">' +
  kitchenBadge(o.kitchen) +
  planButton(o) +
  "</div></div>";
const link = (o) =>
  '<a class="link" href="' +
  esc(o.url) +
  '" target="_blank" rel="noopener noreferrer">' +
  esc(o.source) +
  icon("out") +
  "</a>";
function stationInfo(o) {
  const station = data.stations?.[o.station],
    pin = o.location;
  if (!station)
    return (
      (o.nearby
        ? "Nearest rail station"
        : o.onRoute
          ? "Rail station serving the area"
          : o.locationType === "Outlying village"
            ? "Outlying village · nearest rail town"
            : "Bus connection to") +
      " · " +
      esc(o.station)
    );
  const km =
    L.latLng(station.lat, station.lng).distanceTo([pin.lat, pin.lng]) / 1000;
  const from = {
    address: "the published address",
    street: "the street pin",
    district: "the district pin",
    town: "the town pin",
  }[pin.precision];
  return (
    '<a class="link" href="' +
    esc(station.source) +
    '" target="_blank" rel="noopener noreferrer">' +
    esc(o.station) +
    " station ↗</a> · " +
    (km < 0.1 ? "under 0.1" : km.toFixed(1)) +
    " km straight line from " +
    from +
    "."
  );
}
const reviewHeadings = {
  breach: buying ? "Outside target" : "Outside limits",
  risk: "Check",
  preference: "Trade-off",
};
function reviewNote(o, expanded = false) {
  const issues = o.review?.issues.filter(
    (i) => !buying || expanded || i.rule !== "budget",
  );
  if (!issues?.length) return "";
  const kind = issues[0].kind;
  const heading =
    !buying && o.review.verdict === "check"
      ? "Unconfirmed"
      : reviewHeadings[kind];
  if (expanded) {
    return (
      '<section class="review ' +
      kind +
      '" aria-label="Offer review" tabindex="-1"><ul>' +
      issues
        .map(
          (i) =>
            "<li><strong>" +
            reviewHeadings[i.kind] +
            " · " +
            esc(i.label) +
            "</strong><p>" +
            esc(i.evidence) +
            (i.source
              ? ' <a class="reviewSource" target="_blank" rel="noopener noreferrer" href="' +
                esc(i.source) +
                '">Source ↗</a>'
              : "") +
            "</p></li>",
        )
        .join("") +
      "</ul></section>"
    );
  }
  return (
    '<button type="button" class="review ' +
    kind +
    '" data-action="review" aria-haspopup="dialog">' +
    icon("alert") +
    "<span><strong>" +
    heading +
    "</strong> · " +
    issues.map((i) => esc(i.label)).join(" · ") +
    "</span>" +
    icon("next") +
    "</button>"
  );
}
function card(o) {
  return (
    '<article class="card" data-home="' +
    o.id +
    '">' +
    gallery(o) +
    '<div class="content">' +
    money(o) +
    locationLine(o) +
    "<h3>" +
    esc(o.title) +
    "</h3>" +
    specs(o) +
    reviewNote(o) +
    '<p class="desc">' +
    esc(o.summary) +
    "</p>" +
    extraNotice(o) +
    (!o.review && o.flag ? '<p class="notice">' + esc(o.flag) + "</p>" : "") +
    '<div class="mini move">' +
    icon("calendar") +
    availability +
    " · " +
    esc(o.available) +
    '</div><div class="row foot"><button class="link" data-action="detail">Details & costs ' +
    icon("arrow") +
    "</button>" +
    link(o) +
    "</div></div></article>"
  );
}
const dock = $("#copyDock"),
  manual = $("#manual");
let copyTimer;
modal.addEventListener("close", () => {
  if (!modal.open) restoreCopyDock();
});
$("#dismiss").onclick = () => manual.close();
manual.addEventListener("close", () => {
  $("#exportText").value = "";
});
function manualCopy(heading, value) {
  $("#copyHeading").textContent = heading;
  const area = $("#exportText");
  area.value = value;
  manual.showModal();
  area.focus();
  area.select();
  area.setSelectionRange(0, value.length);
}
function offerLink(o) {
  // An offline preview has no public gallery URL. Never share a local path.
  if (location.protocol === "file:") return o.url;
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  if (o.group !== "new") url.searchParams.set("group", o.group);
  url.searchParams.set("home", o.id);
  return url.href;
}
async function shareOffer(o, button) {
  const url = offerLink(o);
  if (navigator.share) {
    try {
      await navigator.share({ title: o.title + " · " + o.town, url });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    const label = button.querySelector("span");
    label.textContent = "Link copied";
    setTimeout(() => (label.textContent = "Share"), 2500);
  } catch {
    if (modal.open && button.isConnected) manualCopy("Copy offer link", url);
  }
}
function favouriteRequest() {
  const picks = [...saved].map((id) => byId.get(id)).filter(Boolean);
  const lines = picks.map((o) =>
    [
      o.town + (o.area === o.town ? "" : " / " + o.area),
      o.nearby
        ? "Nearby station · " + o.station
        : o.onRoute
          ? "Station · " + o.station
          : o.locationType === "Outlying village"
            ? "Outside rail area"
            : "Bus via " + o.station,
      o.title,
      o.rooms + " rooms",
      o.sqm + " m²",
      o.floor,
      exportPrice(o),
      o.worth && "Worth " + o.worth.score.toFixed(1) + "/10 · " + o.worth.reason,
      o.available,
      kitchenLabel(o.kitchen),
      o.features.filter((f) => f !== "Kitchen").join(", "),
      o.summary,
      o.review?.issues.map((i) => i.label).join(" · "),
      o.url,
    ]
      .filter(Boolean)
      .join(" | "),
  );
  return [
    brand +
      " · Favourites · " +
      data.checked +
      " · " +
      picks.length +
      " selected",
    ...searchInstructions(),
    "Look up each municipality’s current official population online. Save the count, reference date, municipality code and source URL in townPopulations and show the count beside the town on every offer.",
    "Update the English gallery and JSON at " +
      (location.protocol === "file:"
        ? slug
        : location.origin + location.pathname) +
      " with the new results and keep the favourites export. Recheck each ad and show red notes for trade-offs, unknowns and broken requirements. Allow clearly marked budget and size exceptions. Never relax the geographical boundary.",
    ...lines,
  ].join("\n");
}
$("#copyFav").onclick = async () => {
  if (!saved.size) return;
  const value = favouriteRequest();
  clearTimeout(copyTimer);
  try {
    await navigator.clipboard.writeText(value);
    $("#copyStatus").textContent =
      "Copied. Paste into the chat to find " +
      data.nextSearchMinimum +
      " or more similar homes.";
    copyTimer = setTimeout(() => {
      $("#copyStatus").textContent = "";
    }, 4700);
  } catch {
    manualCopy("Copy your favourites", value);
  }
};
function updateSaved() {
  $("#saved").innerHTML =
    icon("star") + 'Favourites <span class="n">' + saved.size + "</span>";
  $("#saved").setAttribute("aria-pressed", onlySaved);
  $("#favouritesOnly").setAttribute("aria-pressed", onlySaved);
  $("#favTip").hidden = !onlySaved || !saved.size;
  if (!storageFailed) $("#storageWarning").hidden = true;
  dock.hidden = saved.size === 0 && $("#storageWarning").hidden;
  $("#copyFav").hidden = saved.size === 0;
  $("#copyFav").innerHTML =
    '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/></svg>Copy favourites <span class="n">' +
    saved.size +
    "</span>";
  $("#copyStatus").textContent = "";
}
function render() {
  updateSaved();
  all("select").forEach((el) => {
    el.parentElement.querySelector("span").textContent =
      el.selectedOptions[0].textContent;
    el.parentElement.classList.toggle("on", el.selectedIndex > 0);
  });
  $("#centre").setAttribute("aria-pressed", centre);
  for (const opt of $("#town").options) {
    if (data.towns.includes(opt.value))
      opt.hidden =
        !onlySaved &&
        !homes.some((o) => o.town === opt.value && inCollection(o));
  }
  const town = $("#town").value,
    limit = +$("#budget").value,
    rooms = +$("#rooms").value,
    area = +$("#area").value,
    feature = $("#feature").value;
  const matchesFeature = (o) =>
    feature === "eventual"
      ? o.occupied === "future"
      : feature === "unknown"
        ? o.occupied === "unknown"
        : feature === "anyKitchen"
          ? !["none", "unknown"].includes(o.kitchen.status)
          : !feature || o.features.includes(feature);
  all("#collections button").forEach((b) =>
    b.setAttribute(
      "aria-pressed",
      !onlySaved && b.dataset.group === collection,
    ),
  );
  $("#town").querySelector('[value="today"]').disabled =
    !onlySaved &&
    !homes.some(
      (o) => inCollection(o) && o.addedVersion === data.roundStartVersion,
    );
  $("#town").querySelector('[value="added"]').hidden =
    (data.newsVersions?.length ?? 1) < 2;
  $("#town").querySelector('[value="added"]').disabled =
    collection === "previous" && !onlySaved;
  collectionNote();
  let list = homes.filter(
    (o) =>
      (onlySaved || inCollection(o)) &&
      (!town ||
        town === o.town ||
        town === o.region ||
        (town === "today" && o.addedVersion === data.roundStartVersion) ||
        (town === "added" && isAddition(o)) ||
        (town === "main" && o.onRoute)) &&
      o.sqm >= area &&
      (!limit || withinLimit(o, limit)) &&
      o.rooms >= rooms &&
      matchesFeature(o) &&
      (!centre || o.locationType === "Central") &&
      (!onlySaved || saved.has(o.id)),
  );
  const cmp = {
    worth: (a, b) => b.worth.score - a.worth.score,
    ...(buying ? { unit: (a, b) => perM(a) - perM(b) } : {}),
    low: (a, b) => price(a) - price(b),
    high: (a, b) => price(b) - price(a),
    large: (a, b) => b.sqm - a.sqm,
    rooms: (a, b) => b.rooms - a.rooms,
    route: (a, b) => data.towns.indexOf(a.town) - data.towns.indexOf(b.town),
  };
  if (cmp[$("#order").value]) list.sort(cmp[$("#order").value]);
  $("#results").textContent =
    list.length +
    (onlySaved
      ? list.length === 1
        ? " favourite"
        : " favourites"
      : list.length === 1
        ? " apartment"
        : " apartments");
  $("#reset").hidden = !(
    town ||
    limit ||
    rooms ||
    area ||
    feature ||
    centre ||
    onlySaved
  );
  $("#cards").innerHTML =
    list.map(card).join("") ||
    '<section class="empty"><h2>' +
      (onlySaved && !saved.size ? "No favourites yet" : "No matches") +
      "</h2><p>" +
      (onlySaved && !saved.size
        ? "Tap the star on a listing to keep it here."
        : "Try another group or change the filters.") +
      '</p><button class="btn primary" data-action="clear">Clear filters</button></section>';
  watchPhotos(cardPhotos, $("#cards"));
  updateMap(list);
  updateViewerList(list);
}
function clearFilters() {
  all("select").forEach((s) => (s.selectedIndex = 0));
  onlySaved = centre = false;
  render();
}
$("#reset").onclick = clearFilters;
function applyToggle() {
  const scrolledPastMap =
    $("#mapBlock").parentNode.getBoundingClientRect().top < 0;
  render();
  if (scrolledPastMap) $("#cards").parentNode.scrollIntoView();
}
$("#centre").onclick = () => {
  centre = !centre;
  applyToggle();
};
$("#favouritesOnly").onclick = () => {
  onlySaved = !onlySaved;
  applyToggle();
};
$("#saved").onclick = () => {
  onlySaved = !onlySaved;
  if (onlySaved) {
    centre = false;
    all("#filters select").forEach((el) => (el.selectedIndex = 0));
  }
  render();
};
all("select").forEach(
  (s) =>
    (s.onchange = () => {
      render();
      if (window.scrollY > $("#filters").offsetHeight + 280)
        $("#cards").parentNode.scrollIntoView({ block: "start" });
    }),
);
const amount = (label, n, cl = "") =>
  '<div class="row ' +
  cl +
  '"><span>' +
  label +
  "</span><b>" +
  (n == null ? "Not stated" : eur(n)) +
  "</b></div>";
function detail(o) {
  document.body.append(dock);
  selected = o;
  modal.classList.remove("zoom");
  modal.innerHTML =
    '<div class="close"><button class="share" data-action="share">' +
    icon("share") +
    '<span aria-live="polite">Share</span></button>' +
    '<button aria-label="Close details" data-action="close" autofocus>' +
    icon("close") +
    "</button></div>" +
    gallery(o, true) +
    '<div class="thumbs">' +
    o.photos
      .map(
        (p, i) =>
          '<button data-action="pick" data-index="' +
          i +
          '" aria-label="Photo ' +
          (i + 1) +
          '" class="' +
          (i === (idx[o.id] || 0) ? "active" : "") +
          '">' +
          photoTag(p, "", true) +
          "</button>",
      )
      .join("") +
    "</div>" +
    '<div class="detail">' +
    locationLine(o, true) +
    '<p class="mini">' +
    (isAddition(o) ? latestBadge : "") +
    stationInfo(o) +
    '</p><h2 id="modalTitle">' +
    esc(o.title) +
    "</h2>" +
    specs(o) +
    reviewNote(o, true) +
    '<div class="mini">' +
    icon("calendar") +
    availability +
    " · " +
    esc(o.available) +
    '</div><p class="copy">' +
    esc(o.summary) +
    "</p>" +
    costPanel(o) +
    "<b>" +
    beforeLabel +
    '</b><p class="copy">' +
    esc(o.terms) +
    '</p><div class="row end"><span class="mini">' +
    (o.posted
      ? "Posted " + date(o.posted)
      : "Checked " + date(o.review?.asOf || data.checked)) +
    '</span><a class="btn primary" target="_blank" rel="noopener noreferrer" href="' +
    esc(o.url) +
    '">Open on ' +
    esc(o.source) +
    icon("out") +
    "</a></div></div>";
  modal.append(dock);
  modal.showModal();
  modal.scrollTop = 0;
  showGalleryPhoto(modal.querySelector(".gallery"));
  watchPhotos(detailThumbs, modal.querySelector(".thumbs"));
}
function change(o, n) {
  if (!o.photos.length) return;
  let i = (idx[o.id] = (n + o.photos.length) % o.photos.length);
  all('.gallery[data-home="' + o.id + '"]').forEach((g) => {
    const img = g.querySelector("img");
    if (g.closest("dialog:not([open])")) return;
    cardPhotos.unobserve(img);
    img.outerHTML = photoTag(o.photos[i], o.title + " · " + (i + 1));
    showGalleryPhoto(g);
    g.querySelector(".count span").textContent =
      i + 1 + " / " + o.photos.length;
    g.querySelector(".cameraPlan").outerHTML = cameraInset(o, o.photos[i]);
  });
  if (modal.open)
    all(".thumbs button").forEach((el, j) => {
      el.classList.toggle("active", i === j);
      if (i === j)
        el.parentNode.scrollLeft =
          el.offsetLeft - el.parentNode.clientWidth / 2 + el.clientWidth / 2;
    });
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const o = byId.get(el.closest("[data-home]")?.dataset.home) || selected;
  switch (el.dataset.action) {
    case "toggleCamera":
      toggleCamera(el);
      break;
    case "plan":
      openPlan(o);
      break;
    case "location":
      showLocation(byId.get(el.dataset.location));
      break;
    case "clear":
      clearFilters();
      break;
    case "detail":
      detail(o);
      break;
    case "share":
      shareOffer(o, el);
      break;
    case "worth":
      dismissWorthTip(el);
      showWorth(o);
      break;
    case "review":
      detail(o);
      modal.querySelector(".review").focus({ preventScroll: true });
      modal.querySelector(".review").scrollIntoView({ block: "center" });
      break;
    case "zoom":
      modal.classList.toggle("zoom");
      modal.scrollTop = 0;
      break;
    case "close":
      modal.close();
      break;
    case "pick":
      change(o, +el.dataset.index);
      break;
    case "prev":
    case "next":
      change(o, (idx[o.id] || 0) + (el.dataset.action === "next" ? 1 : -1));
      break;
    case "save":
      toggleFavourite(o.id);
      break;
  }
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      modal.close();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const tip = $(".worth:hover .worthTip");
    if (tip?.getClientRects().length) {
      e.preventDefault();
      dismissWorthTip(tip.closest("button"));
      return;
    }
  }
  if (
    modal.open &&
    !worthDialog.open &&
    !$("#locationDialog").open &&
    !$("#manual").open &&
    !$("#planDialog").open &&
    ["ArrowLeft", "ArrowRight"].includes(e.key)
  ) {
    e.preventDefault();
    change(
      selected,
      (idx[selected.id] || 0) + (e.key === "ArrowRight" ? 1 : -1),
    );
  }
});
let gesture;
document.addEventListener(
  "touchstart",
  (e) => {
    let g = e.target.closest(".gallery");
    gesture =
      g && !viewer.contains(g) && e.touches.length === 1
        ? [g, e.touches[0].clientX, e.touches[0].clientY]
        : null;
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  (e) => {
    if (!gesture) return;
    const [g, x, y] = gesture,
      dx = e.changedTouches[0].clientX - x,
      dy = e.changedTouches[0].clientY - y;
    gesture = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      let o = byId.get(g.dataset.home);
      change(o, (idx[o.id] || 0) + (dx < 0 ? 1 : -1));
    }
  },
  { passive: true },
);
$("#download").onclick = () => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = slug + "-" + data.checked + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
/*MAP_JS*/
/*PLAN_JS*/
/*VIEWER_JS*/
const startView = new URLSearchParams(location.search);
if (
  startView.get("group") === "latest" ||
  Object.hasOwn(data.groups, startView.get("group"))
)
  collection = startView.get("group");
for (const key of ["town", "rooms", "area", "feature", "budget", "order"]) {
  const select = $("#" + key);
  if ([...select.options].some((o) => o.value === startView.get(key)))
    select.value = startView.get(key);
}
if (
  startView.get("added") === "today" &&
  homes.some(
    (o) => inCollection(o) && o.addedVersion === data.roundStartVersion,
  )
)
  $("#town").value = "today";
else if (
  startView.has("added") &&
  homes.some((o) => inCollection(o) && isAddition(o))
)
  $("#town").value = "added";
render();
if (byId.has(startView.get("home"))) detail(byId.get(startView.get("home")));
