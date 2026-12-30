// Pricing, grouping and labels for this market. Loaded once before the gallery renders.
const price = (o) => (o.warm ?? o.listedPrice) + o.extra;
const costQuestion = (o) => o.costCheck || "heating";
const inCollection = (o, id = collection) =>
  id === "latest" ? isAddition(o) : o.group === id;
const collectionNotes = {
  latest:
    "New to the gallery. Includes " +
    homes.filter((o) => isAddition(o) && o.group === "check").length +
    " with costs to confirm. Ads may have been posted earlier.",
  new: "",
  check:
    "These prices may exclude charges, heating or parking. Check the red notes before comparing totals.",
  archive:
    "Earlier western offers, kept for review only. Availability may have changed.",
  previous:
    "Previously shown homes that still fit the area and budget. These are separate from new matches.",
};
function collectionNote() {
  const note = $("#collectionNote");
  if (
    onlySaved ||
    collection === "latest" ||
    collection === "previous" ||
    collection === "archive"
  ) {
    note.textContent = onlySaved
      ? "Showing favourites across all groups."
      : collectionNotes[collection];
    return;
  }
  const current = $("#town").value;
  const n = homes.filter((o) => inCollection(o) && isAddition(o)).length;
  const latest = homes.filter(
    (o) => inCollection(o) && o.addedVersion === data.roundStartVersion,
  ).length;
  const links = [];
  if (current === "added" || current === "today")
    links.push('<button data-area="">Show all</button>');
  if (latest && current !== "today")
    links.push(
      '<button data-area="today">' +
        icon("news") +
        latest +
        " in latest batch</button>",
    );
  if (n > latest && current !== "added")
    links.push('<button data-area="added">' + n + " marked New</button>");
  links.push(
    collection === "check" ? "Confirm missing costs." : "Exceptions in red.",
  );
  note.innerHTML = links.join(" · ");
}
$("#collectionNote").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  $("#town").value = b.dataset.area;
  render();
};
const availability = "Available";
const beforeLabel = "Before you apply";
const withinLimit = (o, n) => price(o) < n;
const budgetFilter = () =>
  selector("budget", "euro", "Monthly amount", [
    ["", "Any price"],
    ...[850, 900, data.preferredBelow, 1100, 1150, 1200, 1300, 1400, 1500].map(
      (v) => [v, "Under " + eur(v)],
    ),
  ]);
const money = (o) =>
  '<div class="money"><strong>' +
  eur(price(o)) +
  "</strong>" +
  (o.extra
    ? o.group === "check"
      ? "estimate"
      : "total"
    : o.costCheck === "charges"
      ? "listed"
      : o.group === "check" || o.archivedGroup === "check"
        ? "estimate"
        : o.warmCalculated
          ? "estimate"
          : "warm") +
  ' / mo<span class="cold">' +
  (o.cold == null
    ? "Cold rent unknown"
    : eur(o.cold) + " cold" + (o.coldCalculated ? "*" : "")) +
  "</span></div>";
const extraNotice = (o) =>
  o.extra
    ? '<p class="notice">' +
      eur(o.warm) +
      " warm + " +
      eur(o.extra) +
      " " +
      esc(o.extraLabel.toLowerCase()) +
      "</p>"
    : "";
const costPanel = (o) =>
  '<div class="cost">' +
  amount("Base rent · Kaltmiete" + (o.coldCalculated ? "*" : ""), o.cold) +
  amount(
    "Charges & included extras",
    o.cold == null || o.costCheck === "charges" ? null : o.warm - o.cold,
  ) +
  (o.extra
    ? amount("Warm rent · Warmmiete", o.warm) +
      amount(esc(o.extraLabel), o.extra)
    : "") +
  amount(
    o.extra
      ? o.group === "check"
        ? "Estimated total"
        : "Monthly total"
      : o.costCheck === "charges"
        ? "Listed price · confirm charges"
        : o.group === "check" || o.archivedGroup === "check"
          ? "Estimate · confirm " + costQuestion(o)
          : o.warmCalculated
            ? "Estimated monthly total"
            : "Warm rent · Warmmiete",
    price(o),
    "sum",
  ) +
  amount("Deposit · Kaution", o.deposit) +
  (o.coldCalculated
    ? "<p>* Base rent calculated from the advertised warm rent and charges.</p>"
    : "") +
  (o.priceNote ? "<p>" + esc(o.priceNote) + "</p>" : "") +
  (o.additionalSource
    ? '<a class="link" rel="noopener noreferrer" target="_blank" href="' +
      esc(o.additionalSource) +
      '">Compare costs on ' +
      (o.additionalSource.includes("immobilienscout24.de")
        ? "ImmoScout24"
        : "Immowelt") +
      " " +
      icon("out") +
      "</a>"
    : "") +
  "</div>";
const exportPrice = (o) =>
  eur(price(o)) +
  (o.group === "check" || o.archivedGroup === "check"
    ? " before " + costQuestion(o) + " confirmation"
    : o.warmCalculated
      ? " estimated monthly"
      : " monthly");
const searchInstructions = () => [
  "Find at least " +
    data.nextSearchMinimum +
    " new rentals similar to my favourites below. Compare their interiors, layout, location, features and price. Use the linked photos when available. Exclude these examples from the new matches.",
  data.searchArea +
    " Prefer the " +
    data.route[0] +
    " end. Use multiple rental portals and local agencies. Exclude all previously shown offers from new matches. Aim below " +
    eur(data.limitBelow) +
    " per month including warm rent and required extras, ideally below " +
    eur(data.preferredBelow) +
    ". Prefer 3+ rooms around 70 m² or larger. Only occasionally include 2 or 2.5 rooms, preferably at least " +
    data.minimumSqmForTwoRooms +
    " m². Choose well-kept homes for long-term living.",
];
function mapPrice(o, view) {
  const check = o.group === "check" || o.archivedGroup === "check";
  const base = eur(price(o));
  if (view === "pin")
    return (
      base +
      (check
        ? " · confirm " + costQuestion(o)
        : o.warmCalculated
          ? " · estimated"
          : "")
    );
  if (o.costCheck === "charges")
    return base + (view === "group" ? " listed" : " listed · confirm charges");
  if (view === "group")
    return base + (check || o.warmCalculated ? " estimate" : " / mo");
  return (
    base +
    (check
      ? " estimated · confirm " + costQuestion(o)
      : o.warmCalculated
        ? " estimated / mo"
        : " / mo")
  );
}

function selectionRules() {
  const count = homes.filter((o) => o.group === "check").length;
  return {
    priceTitle: `Under ${eur(data.limitBelow)} a month`,
    priceNote:
      `We prefer under ${eur(data.preferredBelow)} including warm rent and required extras. Electricity, internet and the deposit are separate.` +
      (count
        ? ` “${data.groups.check}” lists ${count} with uncertain totals.`
        : ""),
    useTitle: "Long-term living",
    useNote:
      "We look for well-kept homes with practical layouts. Check the move-in date, kitchen terms and the connection to the station.",
  };
}
