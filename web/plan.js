const planDialog = $("#planDialog"),
  planImage = $("#planImage");
function planButton(o) {
  const p = o.layout;
  if (!p) return "";
  return (
    '<button class="planButton" data-action="plan" title="Open floor plan · ' +
    p.confidence +
    '% layout confidence">' +
    icon("plan") +
    "Floor plan <b>" +
    p.confidence +
    "%</b></button>"
  );
}
function roomColour(key) {
  if ("BWQ".includes(key)) return "var(--plan-bath, #dcebee)";
  if ("TVZ".includes(key)) return "var(--plan-outside, #e5eedc)";
  if ("SHGIRUP".includes(key)) return "var(--plan-hall, #f0eee6)";
  if ("LMNE".includes(key)) return "var(--plan-living, #f8e5cb)";
  if (key === "K") return "var(--plan-kitchen, #efddce)";
  return "var(--plan-bedroom, #d9ebe1)";
}
// Place text in a large uninterrupted rectangle even when the room has a recess.
function roomBox(grid, key) {
  let best = 0,
    box;
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < 12; x++) {
      let width = 12 - x;
      for (let j = y; j < grid.length && grid[j][x] === key; j++) {
        let n = 0;
        while (n < width && grid[j][x + n] === key) n++;
        width = n;
        const h = j - y + 1,
          score = width * h + Math.min(width, h);
        if (score > best) {
          best = score;
          box = { x: x + width / 2, y: y + h / 2, w: width, h };
        }
      }
    }
  return box;
}
function levelGeometry(p, grid) {
  const s = 50,
    paths = {},
    seams = [],
    outer = [],
    openings = {};
  function edge(k, n, x, y, horizontal) {
    if (k === n) return;
    const start = "M" + x * s + " " + y * s;
    if (k !== "." && n !== ".") {
      seams.push(start + (horizontal ? "h" : "v") + s);
      const pair = p.connections.find(
        (pair) => pair === k + n || pair === n + k,
      );
      if (pair) (openings[pair] ??= []).push({ x, y, horizontal });
    } else outer.push(start + (horizontal ? "h" : "v") + s);
  }
  grid.forEach((row, y) =>
    [...row].forEach((k, x) => {
      if (k !== ".")
        paths[k] = (paths[k] || "") + "M" + x * s + " " + y * s + "h50v50h-50Z";
      edge(k, row[x - 1] || ".", x, y, false);
      edge(k, grid[y - 1]?.[x] || ".", x, y, true);
      if (x === 11) edge(k, ".", 12, y, false);
      if (y === grid.length - 1) edge(k, ".", x, y + 1, true);
    }),
  );
  return { s, paths, seams, outer, openings };
}
function drawLevel(p, grid, index) {
  const { s, paths, seams, outer, openings } = levelGeometry(p, grid);
  const pat = "noPhoto" + index;
  let svg =
    '<svg class="drawing" viewBox="-9 -9 618 ' +
    (grid.length * s + 18) +
    '" role="group" aria-label="Select a room to check the photos"><defs><pattern id="' +
    pat +
    '" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M0 11L11 0" stroke="var(--plan-hatching, #354d4644)" stroke-width="1.25"/></pattern></defs>';
  for (const [key, path] of Object.entries(paths)) {
    const room = p.rooms[key],
      box = roomBox(grid, key),
      rotate = box.w === 1 && box.h > 1;
    const width = (rotate ? box.h : box.w) * s;
    const text = room.name;
    let lines = [text];
    if (text.length * 11 > width - 8 && text.includes(" ")) {
      const words = text.split(" ");
      lines = [words.shift(), words.join(" ")];
    }
    if (room.listedSqm && box.w >= 2 && box.h >= 2)
      lines.push(room.listedSqm + " m²");
    const size = Math.min(
      21,
      (width - 8) / (Math.max(...lines.map((t) => t.length)) * 0.59),
    );
    svg +=
      '<g role="button" aria-pressed="false" tabindex="0" data-room="' +
      key +
      '" aria-label="' +
      esc(text) +
      " · " +
      room.photos.length +
      ' photos">' +
      '<path class="space" fill="' +
      roomColour(key) +
      '" d="' +
      path +
      '"/>' +
      (room.photos.length
        ? ""
        : '<path d="' +
          path +
          '" fill="url(#' +
          pat +
          ')" pointer-events="none"/>') +
      '<text transform="translate(' +
      box.x * s +
      " " +
      box.y * s +
      ") rotate(" +
      (rotate ? -90 : 0) +
      ')" font-size="' +
      size +
      '" text-anchor="middle" pointer-events="none">' +
      lines
        .map(
          (l, i) =>
            '<tspan x="0" y="' +
            ((i - (lines.length - 1) / 2) * 1.12 + 0.35) * size +
            '">' +
            esc(l) +
            "</tspan>",
        )
        .join("") +
      "</text></g>";
  }
  svg +=
    '<g pointer-events="none" fill="none" stroke="var(--plan-wall, #38534a)"><path stroke-width="2.5" ' +
    (p.planPhoto ? "" : 'stroke-dasharray="7 3" ') +
    'd="' +
    seams.join("") +
    '"/><path stroke-width="6" stroke-linecap="square" d="' +
    outer.join("") +
    '"/>';
  for (const edges of Object.values(openings)) {
    const { x, y, horizontal } = edges[Math.floor((edges.length - 1) / 2)];
    svg +=
      '<g transform="translate(' +
      x * s +
      " " +
      y * s +
      ") rotate(" +
      (horizontal ? 0 : 90) +
      ')"><path d="M8 0h34" stroke="white" stroke-width="6"/><path d="M8 -5V5M42 -5V5" stroke-width="3"/></g>';
  }
  return svg + "</g></svg>";
}
function cameraPlan(p, camera) {
  const { x, y, direction, level, confidence } = camera,
    grid = p.levels[level - 1];
  const { s, paths, seams, outer } = levelGeometry(p, grid);
  const origin = grid[Math.floor(y)][Math.floor(x)];
  const floor =
    p.levels.length > 1 ? (level === 1 ? "Lower" : "Upper") + " level" : "";
  const facing = [
    "up",
    "up and right",
    "right",
    "down and right",
    "down",
    "down and left",
    "left",
    "up and left",
  ][Math.round(direction / 45) % 8];
  const description = esc(
    (floor ? floor + ". " : "") +
      "Estimated camera in " +
      p.rooms[origin].name +
      ", looking " +
      facing +
      " on the sketch. Camera confidence is " +
      confidence +
      ".",
  );
  return (
    '<svg viewBox="-74 -74 748 ' +
    (grid.length * s + 148) +
    '" role="img" aria-label="' +
    description +
    '"><title>' +
    description +
    "</title>" +
    Object.entries(paths)
      .map(
        ([key, path]) =>
          '<path fill="' +
          (key === origin ? "var(--plan-origin, #39836b)" : roomColour(key)) +
          '" d="' +
          path +
          '"/>',
      )
      .join("") +
    '<g fill="none" stroke="var(--plan-outline, #315147)"><path stroke-width="5" d="' +
    seams.join("") +
    '"/><path stroke-width="10" stroke-linecap="square" d="' +
    outer.join("") +
    '"/></g>' +
    '<g transform="translate(' +
    x * s +
    " " +
    y * s +
    ") rotate(" +
    direction +
    ')">' +
    '<path d="M0 0 L-77 -112 Q0 -159 77 -112Z" fill="#ff9a42" opacity=".48"/>' +
    '<path d="M0 -78 L37 -19 L0 -31 L-37 -19Z" fill="#de501b" stroke="white" stroke-width="7" stroke-linejoin="round"/>' +
    '<circle r="26" fill="#e9551b" stroke="white" stroke-width="9"/></g></svg>' +
    "<span>" +
    (floor ? "<b>" + floor + "</b>" : "") +
    "Estimated view</span>"
  );
}
const expandedCameras = new Set();
function cameraInset(o, photo, expanded = expandedCameras.has(o.id)) {
  if (!photo.camera || !o.layout)
    return '<div class="cameraPlan" hidden></div>';
  return (
    '<div class="cameraPlan" data-camera-home="' +
    esc(o.id) +
    '">' +
    '<button class="cameraToggle" data-action="toggleCamera" aria-expanded="' +
    expanded +
    '" aria-label="Toggle miniature floor plan">' +
    icon("hidePlan") +
    icon("plan") +
    "</button>" +
    '<div class="cameraSketch">' +
    cameraPlan(o.layout, photo.camera) +
    "</div></div>"
  );
}
function toggleCamera(button) {
  if (planImage.contains(button)) {
    planImage.dataset.cameraExpanded =
      planImage.dataset.cameraExpanded !== "true";
    button.setAttribute("aria-expanded", planImage.dataset.cameraExpanded);
    fitPlanPhoto();
    return;
  }
  const id = button.closest(".cameraPlan").dataset.cameraHome;
  const expanded = !expandedCameras.has(id);
  if (expanded) expandedCameras.add(id);
  else expandedCameras.delete(id);
  all(
    '.gallery .cameraPlan[data-camera-home="' +
      CSS.escape(id) +
      '"] .cameraToggle',
  ).forEach((toggle) => {
    toggle.setAttribute("aria-expanded", expanded);
  });
}
// Use the empty margins first, moving the photo only as far as the inset needs.
function fitPlanPhoto() {
  if (!planImage.open) return;
  const frame = planImage.querySelector(".photoFrame"),
    inset = planImage.querySelector(".cameraPlan");
  const img = frame.querySelector("img"),
    w = planImage.clientWidth,
    h = planImage.clientHeight;
  frame.style.right = frame.style.bottom = "0px";
  if (
    inset.hidden ||
    planImage.dataset.cameraExpanded !== "true" ||
    !img.naturalWidth
  )
    return;
  const right = inset.offsetWidth + 20,
    bottom = inset.offsetHeight + 20;
  const ratio = img.naturalWidth / img.naturalHeight,
    zoom = img.parentNode.classList.contains("magnify");
  const margin = (need, spare) =>
    Math.ceil(zoom ? need : Math.min(need, Math.max(0, 2 * need - spare))) +
    "px";
  if (Math.min(w - right, h * ratio) >= Math.min(w, (h - bottom) * ratio)) {
    // On short landscape screens the next button also needs to clear the inset.
    frame.style.right =
      bottom + 22 > h / 2 ? right + "px" : margin(right, w - h * ratio);
  } else {
    frame.style.bottom = margin(bottom, h - w / ratio);
  }
}
const planSize = new ResizeObserver(fitPlanPhoto);
function viewPlanPhoto(o, n, room) {
  const shots = room?.photos ?? o.layout.planPhotos ?? [n];
  let index = shots.indexOf(n);
  planImage.dataset.cameraExpanded = "true";
  planImage.onkeydown = null;
  planImage.innerHTML =
    '<button class="mapClose" aria-label="Close image">' +
    icon("close") +
    "</button>" +
    '<div class="photoFrame"><div class="photoScroll"><button class="fullPhoto" aria-label="Toggle image zoom"></button></div>' +
    (shots.length > 1
      ? '<button class="arr prev" aria-label="Previous room photo" aria-keyshortcuts="ArrowLeft">' +
        icon("prev") +
        "</button>" +
        '<button class="arr next" aria-label="Next room photo" aria-keyshortcuts="ArrowRight">' +
        icon("next") +
        "</button>" +
        '<span class="count" role="status"></span>'
      : "") +
    '</div><div class="cameraPlan"></div>';
  planImage.querySelector(".mapClose").onclick = () => planImage.close();
  const target = planImage.querySelector(".fullPhoto"),
    count = planImage.querySelector(".count");
  target.onclick = (e) => {
    const bounds = target.getBoundingClientRect(),
      scroll = target.parentNode;
    const x = e.detail ? (e.clientX - bounds.left) / bounds.width : 0.5;
    const y = e.detail ? (e.clientY - bounds.top) / bounds.height : 0.5;
    const zoom = target.classList.toggle("magnify");
    fitPlanPhoto();
    if (zoom)
      scroll.scrollTo(
        x * target.clientWidth - scroll.clientWidth / 2,
        y * target.clientHeight - scroll.clientHeight / 2,
      );
  };
  function show(step) {
    index = (index + step + shots.length) % shots.length;
    const number = shots[index];
    target.classList.remove("magnify");
    target.parentNode.scrollTo(0, 0);
    const photo = o.photos[number - 1];
    planImage.querySelector(".cameraPlan").outerHTML = cameraInset(
      o,
      photo,
      planImage.dataset.cameraExpanded === "true",
    );
    target.innerHTML = photoTag(
      photo,
      o.title +
        " · " +
        (room ? room.name : "Original plan") +
        " · Listing image " +
        number,
    );
    const img = target.querySelector("img");
    img.onload = fitPlanPhoto;
    loadPhoto(img);
    fitPlanPhoto();
    if (count)
      count.textContent =
        (room?.name || "Original plan") +
        " · " +
        (index + 1) +
        " / " +
        shots.length;
  }
  if (shots.length > 1) {
    planImage.querySelector(".prev").onclick = () => show(-1);
    planImage.querySelector(".next").onclick = () => show(1);
    planImage.onkeydown = (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !["ArrowLeft", "ArrowRight"].includes(e.key)
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      show(e.key === "ArrowRight" ? 1 : -1);
    };
  }
  planImage.showModal();
  show(0);
  planSize.observe(planImage);
  fitPlanPhoto();
}
function openPlan(o) {
  const p = o.layout,
    score = p.confidence,
    original = p.planPhoto;
  const roomCount = Object.values(p.rooms).filter(
    (r) => r.photos.length,
  ).length;
  const drawings = p.planPhotos ?? (original ? [original] : []);
  const mode = original ? "Advertiser plan available" : "Estimated layout";
  const option = (id, text) =>
    '<button data-mode="' + id + '" aria-pressed="false">' + text + "</button>";
  planDialog.innerHTML =
    '<div class="planHead row"><div><h2 id="planTitle">' +
    esc(o.title) +
    "</h2><p>" +
    esc(o.town) +
    " · " +
    o.rooms +
    " rooms · " +
    o.sqm +
    " m² · " +
    esc(o.floor) +
    '</p></div><button class="mapClose" aria-label="Close floor plan">' +
    icon("close") +
    "</button></div>" +
    '<div class="planBody"><section class="planBoard"><div class="planTools">' +
    (original
      ? option("diagram", "English sketch") + option("source", "Original plan")
      : "<strong>" + icon("plan") + " Estimated layout</strong>") +
    "</div>" +
    '<div class="planSketch">' +
    p.levels
      .map(
        (grid, i) =>
          '<div class="planLevel">' +
          (p.levels.length > 1
            ? "<b>" + (i ? "Upper level" : "Lower level") + "</b>"
            : "") +
          drawLevel(p, grid, i) +
          "</div>",
      )
      .join("") +
    '<div class="drawingKey"><span><i></i>No clear photo</span>' +
    (p.connections.length ? "<span><i></i>Supported connection</span>" : "") +
    "</div>" +
    '<p class="planNote">' +
    (original
      ? "Simplified from the listing plan. Check the original for door positions."
      : "One possible arrangement. Dashed lines are estimated room boundaries.") +
    " Sizes are approximate. Any m² figures come from the ad.</p></div>" +
    drawings
      .map(
        (n, i) =>
          '<button class="originalDrawing" data-photo="' +
          n +
          '" hidden>' +
          photoTag(o.photos[n - 1], "Floor plan from the listing") +
          "<span>" +
          icon("size") +
          " Enlarge original" +
          (drawings.length > 1
            ? " " + (i + 1) + " of " + drawings.length
            : "") +
          "</span></button>",
      )
      .join("") +
    '<div id="roomPhotos" aria-live="polite"></div></section>' +
    '<aside class="planAnalysis"><div class="planKicker">' +
    mode +
    '</div><div class="scoreLine"><strong>' +
    score +
    '%</strong> layout confidence</div><div class="planMeter"><i style="width:' +
    score +
    '%"></i></div>' +
    '<div class="planStats">' +
    p.imagesReviewed +
    " images reviewed · " +
    roomCount +
    " of " +
    Object.keys(p.rooms).length +
    " areas linked to photos</div>" +
    "<h3>What the evidence shows</h3><p>" +
    esc(p.evidence) +
    "</p><h3>What to verify</h3><p>" +
    esc(p.uncertainty) +
    "</p>" +
    "<details><summary>How to read the score</summary><p>This is a subjective estimate of the overall room arrangement. An advertiser drawing carries the most weight. Distinct views, connecting doors and a room count consistent with the area help. Missing rooms, repeated angles and contradictions lower the score. It is not a measured probability or a guarantee of dimensions.</p></details></aside></div>";
  const board = $("#roomPhotos");
  let selectedRoom;
  function selectRoom(key) {
    const room = p.rooms[key];
    selectedRoom = room;
    all("#planDialog [data-room]").forEach((node) =>
      node.setAttribute("aria-pressed", node.dataset.room === key),
    );
    board.innerHTML =
      '<div class="roomTitle"><b>' +
      esc(room.name) +
      (room.listedSqm ? " · " + room.listedSqm + " m²" : "") +
      "</b><small>Choose a room above</small></div>" +
      (room.photos.length
        ? '<div class="roomShots">' +
          room.photos
            .map(
              (n) =>
                '<button data-photo="' +
                n +
                '" aria-label="Enlarge ' +
                esc(room.name) +
                " photo " +
                n +
                '">' +
                photoTag(o.photos[n - 1], "", true) +
                "<b>" +
                n +
                "</b></button>",
            )
            .join("") +
          "</div>"
        : '<p class="noShot">' +
          (original
            ? "See the advertiser’s plan. No clear separate photo of this area."
            : "No clear photo of this area. Its position and size are inferred.") +
          "</p>");
    watchPhotos(roomThumbs, board);
  }
  function switchMode(mode) {
    all("#planDialog [data-mode]").forEach((b) =>
      b.setAttribute("aria-pressed", mode === b.dataset.mode),
    );
    $(".planSketch").hidden = board.hidden = mode === "source";
    for (const drawing of all("#planDialog .originalDrawing")) {
      const img = drawing.querySelector("img");
      drawing.hidden = mode !== "source";
      if (!drawing.hidden && !img.hasAttribute("src")) loadPhoto(img);
    }
  }
  planDialog.querySelector(".mapClose").onclick = () => planDialog.close();
  planDialog.onclick = (e) => {
    if (e.target === planDialog) {
      closeBackdrop(e);
      return;
    }
    const el = e.target.closest("[data-room],[data-mode],[data-photo]");
    if (!el) return;
    if (el.dataset.room) selectRoom(el.dataset.room);
    if (el.dataset.mode) switchMode(el.dataset.mode);
    if (el.dataset.photo)
      viewPlanPhoto(
        o,
        +el.dataset.photo,
        board.contains(el) ? selectedRoom : null,
      );
  };
  planDialog.onkeydown = (e) => {
    if (e.target.dataset.room && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      selectRoom(e.target.dataset.room);
    }
  };
  selectRoom(
    Object.keys(p.rooms).sort(
      (a, b) => p.rooms[b].photos.length - p.rooms[a].photos.length,
    )[0],
  );
  switchMode("diagram");
  planDialog.showModal();
  planDialog.scrollTop = 0;
}
function closeBackdrop(e) {
  const dlg = e.currentTarget,
    r = dlg.getBoundingClientRect();
  if (
    e.target === dlg &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
    dlg.close();
}
planImage.onclick = closeBackdrop;
planImage.onclose = () => {
  // A thumbnail can reopen the viewer before the previous close event arrives.
  if (planImage.open) return;
  planSize.disconnect();
  planImage.onkeydown = null;
  planImage.replaceChildren();
};
