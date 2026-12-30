// Pricing, grouping and labels for this market. Loaded once before the gallery renders.
const price = (o) => o.price + o.extra;
const delta = (o) => price(o) - data.budget;
const gap = (o) =>
  delta(o) === 0
    ? "On target"
    : eur(Math.abs(delta(o))) + (delta(o) > 0 ? " over" : " under");
const perM = (o) => Math.round(o.price / o.sqm);
const inCollection = (o, id = collection) =>
  id === "latest"
    ? isAddition(o)
    : id === "budget"
      ? delta(o) <= 0
      : id === "vacant"
        ? o.occupied === "vacant"
        : id === "tenanted"
          ? o.occupied === "tenanted"
          : id === "local"
            ? o.town === data.route[0]
            : true;
const collectionNotes = {
  latest: "New to this gallery. Advertisements may be older.",
  new: "Prices include known mandatory extras. Purchase fees are separate.",
  budget: "At or below " + eur(data.budget) + " before purchase fees.",
  vacant: "Advertised as currently vacant. Confirm before viewing.",
  tenanted: "An existing tenancy is reported. Do not assume vacant possession.",
  local:
    "Includes nearby districts within the municipality. Open Details for the serving station and distance from the map pin.",
};
function collectionNote() {
  $("#collectionNote").textContent = onlySaved
    ? "Showing favourites across all groups."
    : collectionNotes[collection];
}
const availability = "Possession";
const beforeLabel = "Before you buy";
const withinLimit = (o, n) => price(o) <= n;
const budgetFilter = () =>
  selector("budget", "euro", "Purchase price", [
    ["", "Any price"],
    ...[
      ...new Set([
        100000,
        125000,
        data.budget,
        160000,
        175000,
        200000,
        225000,
        250000,
        300000,
        350000,
      ]),
    ]
      .sort((a, b) => a - b)
      .map((v) => [v, "Up to " + eur(v)]),
  ]);
const money = (o) =>
  '<div class="money"><strong>' +
  eur(price(o)) +
  "</strong><span>" +
  eur(perM(o)) +
  '/m²</span><span class="cold ' +
  (delta(o) > 0 ? "over" : "within") +
  '">' +
  gap(o) +
  "</span></div>";
const extraNotice = (o) =>
  o.extra
    ? '<p class="notice">' +
      eur(o.price) +
      " + " +
      eur(o.extra) +
      " " +
      esc(o.extraLabel.toLowerCase()) +
      "</p>"
    : "";
const costPanel = (o) =>
  '<div class="cost">' +
  amount("Asking price · Kaufpreis", o.price) +
  (o.extra ? amount(esc(o.extraLabel), o.extra) : "") +
  '<div id="detailEstimate"></div>' +
  '<button class="btn primary" id="estimate" aria-haspopup="dialog" aria-controls="mortgage">' +
  icon("euro") +
  "Edit mortgage estimate" +
  icon("arrow") +
  "</button>" +
  '<details class="listingCosts"><summary>Listing details</summary>' +
  '<div class="row"><span>Target before fees · ' +
  eur(data.budget) +
  "</span><b>" +
  gap(o) +
  "</b></div>" +
  amount("Price per m²", perM(o)) +
  amount("Listed monthly Hausgeld", o.hausgeld) +
  '<div class="row fee"><span>Buyer commission</span><b>' +
  esc(o.commission || "Not stated") +
  "</b></div></details>" +
  (o.priceNote ? "<p>" + esc(o.priceNote) + "</p>" : "") +
  "</div>" +
  (o.secondaryUrl
    ? '<p><a class="link" rel="noopener noreferrer" target="_blank" href="' +
      esc(o.secondaryUrl) +
      '">Compare the other listing ' +
      icon("out") +
      "</a></p>"
    : "");
const exportPrice = (o) => eur(price(o)) + " purchase · " + gap(o);
const searchInstructions = () => [
  "Find at least " +
    data.nextSearchMinimum +
    " new flats for sale similar to my favourites. Exclude these and previously seen flats. Compare photos, layout, location, occupancy and purchase costs.",
  data.searchArea +
    " Prefer " +
    data.route[0] +
    ", 3 rooms and 70 m² or more. Aim for " +
    eur(data.budget) +
    " including mandatory purchases and clearly state any overrun. Check Hausgeld, broker fees, renovations and possession.",
];
const mapPrice = (o, view) => eur(price(o)) + " · " + gap(o);

function selectionRules() {
  return {
    priceTitle: `Up to ${eur(data.budget)}`,
    priceNote:
      "We add compulsory purchases such as parking to the asking price. Taxes, notary, registration, commission and renovations are separate.",
    useTitle: "When you can move in",
    useNote:
      "We favour homes you can move into. Tenanted flats and uncertain handovers remain visible for comparison. Check possession, monthly Hausgeld and any major work.",
  };
}
