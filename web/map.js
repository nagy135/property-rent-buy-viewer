const mapBlock = $("#mapBlock"),
  expandMap = $("#expandMap"),
  locationDialog = $("#locationDialog"),
  groupDialog = $("#groupDialog");
const coords = (o) => [o.location.lat, o.location.lng];
const cities = data.map.referenceCities.map((c) => ({
  ...c,
  point: L.latLng(c.lat, c.lng),
}));
const cityPoints = cities.map((c) => c.point);
const overviewZoomLimit = { address: 16, street: 14, district: 13, town: 12 };
const localZoom = { address: 11, street: 9, district: 8, town: 7 };
const precisionInfo = {
  address: "Address shown in the listing",
  street: "Approximate · Street only, house number unavailable",
  district: "Approximate · Centre of the named district",
  town: "Approximate · Town centre",
};
function makeMap(id) {
  const map = L.map(id, {
    minZoom: 6,
    maxZoom: 19,
    zoomSnap: 0.25,
    scrollWheelZoom: false,
    zoomAnimation: false,
    trackResize: false,
  });
  map.attributionControl.setPrefix(false);
  const tiles = L.tileLayer(data.map.tileUrl, {
    attribution:
      '<a href="' +
      esc(data.map.copyright) +
      '" target="_blank" rel="noopener">' +
      esc(data.map.attribution) +
      "</a>",
    maxZoom: 19,
  });
  const el = map.getContainer();
  tiles.on("load", () =>
    el.classList.toggle(
      "noTiles",
      !el.querySelector("img.leaflet-tile-loaded"),
    ),
  );
  tiles.addTo(map);
  addCityLabels(map);
  return map;
}
const overview = makeMap("overview"),
  pins = L.layerGroup().addTo(overview);
let mapped = [],
  localMap,
  localPin;
function fitHomes() {
  if (!mapped.length) return;
  overview.invalidateSize({ pan: false });
  const maxZoom = Math.min(
    ...mapped.map((o) => overviewZoomLimit[o.location.precision]),
  );
  overview.fitBounds([...cityPoints, ...mapped.map(coords)], {
    paddingTopLeft: [65, overview.getSize().x < 600 ? 63 : 48],
    paddingBottomRight: [29, 35],
    maxZoom,
    animate: false,
  });
}
// Combine close pins in screen space. Identical locations stay together at every zoom.
function groupsAtZoom() {
  const groups = mapped.map((o) => ({
    point: overview.project(coords(o)),
    items: [o],
  }));
  while (groups.length > 1) {
    let pair,
      distance = 35;
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        const d = groups[i].point.distanceTo(groups[j].point);
        if (d < distance) {
          distance = d;
          pair = [i, j];
        }
      }
    if (!pair) break;
    const [i, j] = pair,
      a = groups[i],
      b = groups[j];
    a.point = a.point
      .multiplyBy(a.items.length)
      .add(b.point.multiplyBy(b.items.length))
      .divideBy(a.items.length + b.items.length);
    a.items.push(...b.items);
    groups.splice(j, 1);
  }
  return groups;
}
function drawPins() {
  pins.clearLayers();
  for (const { point, items } of groupsAtZoom()) {
    const n = items.length,
      one = items[0];
    const title =
      n === 1
        ? one.location.label + " · " + mapPrice(one, "pin")
        : n +
          " apartments · " +
          [...new Set(items.map((o) => o.town))].join(", ");
    const marker = L.marker(overview.unproject(point), {
      title,
      riseOnHover: true,
      icon: L.divIcon({
        className: "homePin" + (n === 1 ? " single" : ""),
        html: n === 1 ? icon("rooms") : String(n),
        iconSize: [30, 30],
      }),
    }).addTo(pins);
    const node = marker.getElement();
    node.dataset.count = n;
    node.setAttribute("aria-label", title);
    const open = () => (n === 1 ? detail(one) : showGroup(items));
    marker.on("click", open);
    node.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    };
  }
  overview.fire("pinschanged");
}
function updateMap(list) {
  mapped = list;
  mapBlock.hidden = !list.length;
  pins.clearLayers();
  if (!list.length) return;
  fitHomes();
  drawPins();
}
overview.once("load", () => overview.on("zoomend", drawPins));
new ResizeObserver(fitHomes).observe($("#overview"));
$("#fitMap").innerHTML = icon("size");
$("#fitMap").onclick = fitHomes;
icons.expand = "M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6";
icons.collapse = "M10 4v6H4M14 4v6h6M20 14h-6v6M10 20v-6H4";
function setExpanded(on) {
  mapBlock.classList.toggle("expanded", on);
  if (L.Browser.mobile) {
    if (on) overview.dragging.enable();
    else overview.dragging.disable();
  }
  expandMap.setAttribute("aria-expanded", on);
  expandMap.innerHTML = on
    ? icon("collapse") + "Collapse map"
    : icon("expand") + "Expand map";
}
setExpanded(false);
expandMap.onclick = () => {
  const on = !mapBlock.classList.contains("expanded");
  setExpanded(on);
  fitHomes();
  if (on || mapBlock.getBoundingClientRect().top < 0)
    mapBlock.scrollIntoView({ block: "start" });
};
function showGroup(items) {
  $("#groupHeading").textContent = items.length + " apartments in this area";
  const list = $("#groupList");
  list.replaceChildren();
  for (const o of mapped.filter((o) => items.includes(o))) {
    const item = document.createElement("button");
    item.className = "groupHome";
    item.innerHTML =
      (o.photos.length ? photoTag(o.photos[0], "", true) : icon("camera")) +
      "<span>" +
      (isAddition(o) ? latestBadge : "") +
      "<b>" +
      esc(o.location.label) +
      "</b><br>" +
      esc(mapPrice(o, "group")) +
      " · " +
      o.rooms +
      " rooms · " +
      o.sqm +
      " m²</span>" +
      icon("next");
    item.onclick = () => {
      groupDialog.close();
      detail(o);
    };
    list.append(item);
  }
  groupDialog.showModal();
  groupDialog.scrollTop = 0;
  watchPhotos(mapThumbs, list);
}
for (const dlg of [groupDialog, locationDialog]) {
  const close = dlg.querySelector(".mapClose");
  close.innerHTML = icon("close");
  close.onclick = () => dlg.close();
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return;
    const b = dlg.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      dlg.close();
  });
}
function fitLocation() {
  if (!locationDialog.open || !localPin) return;
  localMap.invalidateSize({ pan: false });
  const point = localPin.getLatLng(),
    size = localMap.getSize();
  const bounds = L.latLngBounds([...cityPoints, point]);
  // Keep the preferred zoom and centre as close to the home as the three cities allow.
  const z = Math.min(
    localPin.options.preferredZoom,
    localMap.getBoundsZoom(bounds, false, L.point(94, 90)),
  );
  const nw = localMap.project(bounds.getNorthWest(), z),
    se = localMap.project(bounds.getSouthEast(), z);
  const centre = localMap.project(point, z);
  centre.x = Math.max(
    se.x - size.x / 2 + 30,
    Math.min(centre.x, nw.x + size.x / 2 - 64),
  );
  centre.y = Math.max(
    se.y - size.y / 2 + 36,
    Math.min(centre.y, nw.y + size.y / 2 - 54),
  );
  localMap.setView(localMap.unproject(centre, z), z, { animate: false });
  localMap.fire("pinschanged");
}
function showLocation(o) {
  const { label, precision, lat, lng } = o.location,
    z = localZoom[precision];
  $("#mapHeading").textContent = label;
  $("#mapHome").textContent = o.title + " · " + mapPrice(o, "detail");
  $("#accuracy").innerHTML =
    precisionInfo[precision] +
    (data.stations?.[o.station] ? " · " + stationInfo(o) : "");
  $("#distances").innerHTML = cities
    .map((city) => {
      const km = city.point.distanceTo(coords(o)) / 1000;
      const label =
        km === 0
          ? "Same pin"
          : km < 0.1
            ? "&lt; 0.1 km"
            : km.toFixed(km < 10 ? 1 : 0) + " km";
      return "<div><dt>" + esc(city.name) + "</dt><dd>" + label + "</dd></div>";
    })
    .join("");
  $("#openMap").href =
    "https://www.openstreetmap.org/?mlat=" +
    lat +
    "&mlon=" +
    lng +
    "#map=" +
    z +
    "/" +
    lat +
    "/" +
    lng;
  locationDialog.showModal();
  locationDialog.scrollTop = 0;
  if (!localMap) {
    localMap = makeMap("localMap");
    localMap.scrollWheelZoom.enable();
    new ResizeObserver(fitLocation).observe($("#localMap"));
  }
  if (localPin) localPin.remove();
  localPin = L.marker([lat, lng], {
    preferredZoom: z,
    interactive: false,
    keyboard: false,
    title: label,
    icon: L.divIcon({
      className:
        "locationPin" + (precision === "address" ? " exact" : " approximate"),
      html: icon("pin"),
      iconSize: [40, 40],
      iconAnchor: [20, 37],
    }),
  }).addTo(localMap);
  fitLocation();
}

// Draw the city layer below the clickable home pins. Keep labels clear of controls
// and use short leader lines when a city and a home have the same coordinates.
function addCityLabels(map) {
  const layer = L.DomUtil.create(
    "div",
    "cityLayer",
    map.getPane("overlayPane"),
  );
  const labels = cities.map((city) => {
    const marker = L.DomUtil.create("div", "cityMark", layer);
    const line = L.DomUtil.create("i", "cityLine", marker);
    const label = L.DomUtil.create("span", "cityName", marker);
    label.textContent = city.name;
    return { city, marker, line, label };
  });
  function layout() {
    const { x: w, y: h } = map.getSize();
    if (!w || !h) return;
    L.DomUtil.setPosition(layer, map.containerPointToLayerPoint([0, 0]));
    const blocked = [
      [0, 0, 49, map === overview ? 126 : 83],
      [w - 168, h - 20, w, h],
    ];
    if (map === overview) blocked.push([w - 145, 0, w, 50]);
    map.eachLayer((m) => {
      if (!(m instanceof L.Marker)) return;
      const { x, y } = map.latLngToContainerPoint(m.getLatLng());
      blocked.push(
        m === localPin
          ? [x - 19, y - 38, x + 19, y + 3]
          : [x - 17, y - 17, x + 17, y + 17],
      );
    });
    const points = cityPoints.map((c) => map.latLngToContainerPoint(c));
    const obstacles = blocked.slice();
    points.forEach(({ x, y }) => blocked.push([x - 6, y - 6, x + 6, y + 6]));
    labels.forEach(({ marker, line, label }, i) => {
      const point = points[i];
      // Once the user zooms past a city, point towards it from the map edge.
      const x = Math.max(9, Math.min(w - 9, point.x)),
        y = Math.max(9, Math.min(h - 9, point.y));
      label.classList.toggle(
        "shared",
        obstacles.some(
          ([a, b, c, d]) =>
            x >= a - 4 && x <= c + 4 && y >= b - 4 && y <= d + 4,
        ),
      );
      marker.classList.toggle("outside", x !== point.x || y !== point.y);
      marker.style.setProperty(
        "--bearing",
        Math.atan2(point.y - y, point.x - x) + "rad",
      );
      L.DomUtil.setPosition(marker, L.point(x, y));
      const width = label.offsetWidth,
        height = label.offsetHeight;
      let best = Infinity,
        left = 0,
        top = 0;
      // Place the three reference labels west, below and east.
      const [dx, dy] = [
        [-1, 0],
        [0, 1],
        [1, 0],
      ][i] || [0, 1];
      for (let r = 1; r <= 16; r++) {
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8,
            ux = Math.cos(a),
            uy = Math.sin(a);
          const mx = Math.round(x + ux * (width / 2 + 6 + r * 8)),
            my = Math.round(y + uy * (height / 2 + 6 + r * 8));
          const l = Math.max(
            5,
            Math.min(w - width - 5, Math.round(mx - width / 2)),
          );
          const t = Math.max(
            5,
            Math.min(h - height - 5, Math.round(my - height / 2)),
          );
          if (
            blocked.some(
              ([a, b, c, d]) =>
                l < c + 2 &&
                l + width > a - 2 &&
                t < d + 2 &&
                t + height > b - 2,
            )
          )
            continue;
          const cost =
            Math.hypot(l + width / 2 - x, t + height / 2 - y) -
            18 * (ux * dx + uy * dy);
          if (cost < best) {
            best = cost;
            left = l;
            top = t;
          }
        }
        if (best < r * 8) break;
      }
      blocked.push([left, top, left + width, top + height]);
      label.style.left = left - x + "px";
      label.style.top = top - y + "px";
      const vx = left + width / 2 - x,
        vy = top + height / 2 - y;
      line.style.width = Math.hypot(vx, vy) + "px";
      line.style.transform = "rotate(" + Math.atan2(vy, vx) + "rad)";
    });
  }
  let frame;
  map.on("move resize pinschanged", () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = null;
        layout();
      });
  });
}
