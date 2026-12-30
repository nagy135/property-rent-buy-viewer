function setupCriteria() {
  const trigger = $("#conditions");
  const dialog = $("#criteria");
  const select = $("#whyHome");
  const panel = $("#whyMatch");
  const { priceTitle, priceNote, useTitle, useNote } = selectionRules();
  const minimum = data.minimumSqmForTwoRooms;
  const rules = [
    [
      "pin",
      data.route.join(" to "),
      `We prefer homes near ${data.route[0]}. ${data.searchArea}`,
    ],
    ["euro", priceTitle, priceNote],
    [
      "size",
      "Prefer 3+ rooms and 70 m² or more",
      `Smaller three-room flats qualify. We look for at least ${data.minimumRooms} rooms and require ${minimum} m² for flats with fewer than 3 rooms. The living room counts as a room.`,
    ],
    ["calendar", useTitle, useNote],
  ];
  trigger.innerHTML = icon("info") + "Why these homes?";
  $("#criteriaClose").innerHTML = icon("close");
  $("#criteriaMeta").textContent =
    `${buying ? "For sale" : "For rent"} · ${homes.length} listings · Checked ${date(data.checked)}`;
  $("#whyRules").innerHTML = rules
    .map(
      ([symbol, title, body]) =>
        `<div class="rule">${icon(symbol)}<div><dt>${esc(title)}</dt><dd>${esc(body)}</dd></div></div>`,
    )
    .join("");
  const count = (verdict) =>
    homes.filter((o) => o.review?.verdict === verdict).length;
  const exceptions = count("breach");
  const checks = count("check");
  const note = $("#whyExceptions");
  note.hidden = !exceptions && !checks;
  note.innerHTML =
    "<b>Why include exceptions?</b> We kept " +
    [
      exceptions && `${exceptions} outside the price or size limits`,
      checks && `${checks} needing confirmation`,
    ]
      .filter(Boolean)
      .join(" and ") +
    " for comparison. Red notes explain each issue.";
  select.add(new Option("Choose a listing", ""));
  for (const home of homes)
    select.add(new Option(`${home.town} — ${home.title}`, home.id));
  select.onchange = () => {
    const home = byId.get(select.value);
    panel.replaceChildren();
    panel.hidden = !home;
    if (!home) return;
    const facts = document.createElement("strong");
    facts.textContent = [
      home.town,
      home.rooms + (home.rooms === 1 ? " room" : " rooms"),
      home.sqm + " m²",
      exportPrice(home),
    ].join(" · ");
    const assessment = document.createElement("p");
    assessment.textContent = home.worth?.reason || home.summary;
    panel.append(facts, assessment);
    panel.insertAdjacentHTML("beforeend", reviewNote(home, true));
    const details = document.createElement("button");
    details.className = "link";
    details.innerHTML = "Details &amp; costs " + icon("arrow");
    details.onclick = () => {
      dialog.close();
      detail(home);
    };
    panel.append(details);
    dialog.scrollTop = $(".perHome").offsetTop - $(".whyHead").offsetHeight;
  };
  trigger.onclick = () => {
    select.value = "";
    panel.hidden = true;
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  $("#criteriaClose").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
}
setupCriteria();
