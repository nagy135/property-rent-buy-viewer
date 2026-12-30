// Fixed monthly instalments that fully repay the loan over the chosen term.
function monthlyPayment(principal, annualRate, years) {
  const months = years * 12;
  const rate = annualRate / 1200;
  if (!rate) return principal / months;
  return (principal * rate) / -Math.expm1(-months * Math.log1p(rate));
}

function commissionRate(text = "") {
  if (/^(no buyer commission|none( \(private seller\))?)$/i.test(text))
    return 0;
  const match = /^(\d+(?:[.,]\d+)?)\s*%(?: incl\. VAT| · confirm)?$/i.exec(
    text,
  );
  return match ? Number(match[1].replace(",", ".")) : null;
}

const mortgageTerms = [30, 20, 10];

function medianDues(list) {
  const values = list
    .filter((o) => Number.isFinite(o.hausgeld) && o.sqm > 0)
    .map((o) => o.hausgeld / o.sqm)
    .sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  if (!values.length) return null;
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

function setupMortgage() {
  const dialog = $("#mortgage");
  const feeHelp = $("#feeHelp");
  const defaults = JSON.parse($("#loanDefaults").textContent);
  const fields = Object.fromEntries(
    all("#mortgage input").map((input) => [input.id, input]),
  );
  const value = (key) => fields[key].valueAsNumber;
  const money = (n) => eur(Math.round(n));
  const typicalDues = defaults.rates ? medianDues(homes) : null;
  const overrides = new Set();
  const market = defaults.rates;
  if (market) {
    $("#rateInfo").hidden = false;
    $("#rateDate").textContent = date(market.asOf);
    for (const source of market.sources) {
      const line = document.createElement("p");
      const link = document.createElement("a");
      link.textContent = source.name;
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      line.append(link, " · ", source.note);
      $("#rateInfo").append(line);
    }
  }
  let home;
  let estimatedDues;

  function resetHousehold() {
    fields.cash.value = defaults.cash ?? 0;
    fields.income1.value = defaults.income1 ?? "";
    fields.income2.value = defaults.income2 ?? "";
    overrides.clear();
    fields.registry.value = fields.registry.defaultValue;
    fields.transferTax.value = data.viewer.transferTaxPct ?? "";
    fields.separateFees.checked = false;
  }

  function resetHome() {
    fields.purchase.value = price(home);
    estimatedDues =
      home.hausgeld == null && typicalDues != null
        ? Math.round(home.sqm * typicalDues)
        : null;
    fields.dues.value = home.hausgeld ?? estimatedDues ?? "";
    if (estimatedDues != null)
      $("#duesNote").textContent =
        `Estimate · ${eur(typicalDues)} per m² based on the gallery median. Confirm with the seller.`;
    fields.broker.value = commissionRate(home.commission) ?? "";
    $("#commissionNote").textContent =
      "Listing · " + (home.commission || "Not stated");
    $("#loanFees").open =
      !fields.broker.value ||
      !fields.transferTax.value ||
      /confirm/i.test(home.commission);
    update();
  }

  const feeLabels = {
    transferTax: "Property transfer tax",
    registry: "Notary and land registry",
    broker: "Buyer commission",
  };

  function financing(separate) {
    const purchase = value("purchase");
    const cash = value("cash");
    const rate = Object.keys(feeLabels).reduce(
      (sum, key) => sum + value(key),
      0,
    );
    const fees = (purchase * rate) / 100;
    const deposit = Math.min(
      purchase,
      Math.max(0, cash - (separate ? 0 : fees)),
    );
    return {
      purchase,
      cash,
      fees,
      deposit,
      principal: purchase - deposit,
      paid: deposit + fees,
    };
  }

  const fieldHelp = $("#fieldHelp");
  const visualHelp = $("#visualHelp");
  visualHelp.onclick = () => {
    const enabled = visualHelp.getAttribute("aria-checked") !== "true";
    visualHelp.setAttribute("aria-checked", String(enabled));
    visualHelp.querySelector("small").textContent = enabled
      ? "F · Money metro"
      : "Text only";
  };
  function showMetro(target, topic) {
    target.replaceChildren();
    target.hidden = visualHelp.getAttribute("aria-checked") !== "true";
    if (target.hidden) return;
    if (Object.values(fields).some((field) => !field.validity.valid)) {
      target.textContent = "Check the highlighted inputs to see your diagram.";
      return;
    }
    if (topic === "dues" && !fields.dues.value) {
      target.textContent = "Enter monthly Hausgeld to see this diagram.";
      return;
    }
    const separate = fields.separateFees.checked;
    const costs = financing(separate);
    const values = {
      ...costs,
      separate,
      extra: Math.min(home.extra || 0, costs.purchase),
    };
    for (const field of Object.values(fields)) {
      if (field.type === "number") values[field.id] = value(field.id) || 0;
    }
    drawMoneyMetro(target, topic, values);
  }
  const fieldTitle = (input) =>
    document.getElementById(input.getAttribute("aria-labelledby"));
  const tips = {
    cash: [
      "Cash upfront",
      "This is the money you can put toward buying the home now. By default, it pays the buying fees first. The rest is your down payment, which reduces how much you borrow.",
      "Enter the savings you plan to spend in euros. Leave out any money you want to keep for moving, repairs or emergencies.",
    ],
    purchase: [
      "Price including extras",
      "This is the amount you would pay the seller. It includes anything you must buy with the home, such as a required parking space.",
      "Enter your offer plus any required extras. For example, a €200,000 home with a €10,000 garage comes to €210,000. The calculator adds the buying fees separately.",
    ],
    income1: [
      "First person’s take-home pay",
      "Net pay is the money you receive after taxes and payroll deductions. The calculator uses it to show how much of your household pay would go toward housing each month.",
      "Enter one person’s usual monthly take-home pay in euros. If you enter the household total here, leave Net pay 2 blank. You can skip both fields and still see the mortgage payment.",
    ],
    income2: [
      "Second person’s take-home pay",
      "The calculator adds this to the first person’s pay to work out your household income. It changes the income share shown in the table. Your mortgage payment stays the same.",
      "Enter the second person’s monthly pay after taxes and payroll deductions. Leave this blank if there is only one income or you already included it in Net pay 1.",
    ],
    dues: [
      "Hausgeld",
      "This is the monthly amount an apartment owner pays toward shared building costs. It can cover cleaning, building management and savings for future repairs.",
      "Use the monthly amount in the building’s budget (Wirtschaftsplan). Check whether heating and water are included. If you leave it blank, the table shows only the mortgage payment.",
    ],
    interest: [
      "Annual interest",
      "Interest is what the bank charges for lending you money. It depends on how much you still owe. Each monthly payment covers interest and pays back part of your loan.",
      "Use the bank’s annual borrowing rate (Sollzins) for each option. For a rate of 4%, enter 4. A higher rate means a higher monthly payment for the same loan and term.",
    ],
    transferTax: [
      "Property transfer tax",
      "Grunderwerbsteuer is a one-time tax on buying property in Germany. The rate depends on the state where the home is located.",
      "Enter the percentage for the property’s state. The calculator estimates this tax on the price including required extras.",
    ],
    registry: [
      "Notary and land registry",
      "The notary handles the legal paperwork for the sale. The land registry (Grundbuch) records who owns the property. Both charge fees.",
      "Enter their combined estimated cost as a percentage of the purchase price. The starting value of 2% is an estimate. Replace it if you have a more precise quote.",
    ],
    broker: [
      "Buyer commission",
      "This is your share of the real estate agent’s fee (Maklerprovision). It’s a one-time buying cost.",
      "Use the buyer’s percentage including VAT from the listing or agent’s agreement. Enter 0 if the seller confirms there is no buyer fee. If it’s unclear, ask the agent.",
    ],
  };
  for (const years of mortgageTerms) {
    tips["interest" + years] = [
      `Interest over ${years} years`,
      `This row assumes you pay off the entire loan in ${years * 12} monthly payments. Each payment includes the bank’s interest and part of the amount you borrowed.`,
      `Enter the annual rate (Sollzins) for the ${years}-year option. For 4%, enter 4. The calculator keeps that rate for all ${years} years. If your bank fixes it for a shorter period, your payments could change later.`,
    ];
  }
  for (const button of all("#mortgage .loanHint")) {
    button.insertAdjacentHTML("beforeend", icon("info"));
    if (button.id === "explainFees") continue;
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", fieldHelp.id);
    button.onclick = () => {
      const key = button.id.replace(/Title$/, "");
      const [title, meaning, entry] = tips[key];
      $("#fieldHelpTitle").textContent = title;
      $("#fieldMeaning").textContent = meaning;
      const showCost =
        key in feeLabels &&
        fields[key].validity.valid &&
        fields.purchase.validity.valid;
      $("#fieldEntry").textContent = showCost
        ? entry +
          ` At ${value(key)}% of ${money(value("purchase"))}, that’s about ${money((value(key) * value("purchase")) / 100)}.`
        : entry;
      showMetro($("#fieldMetro"), key);
      fieldHelp.showModal();
      fieldHelp.scrollTop = 0;
    };
  }

  function explainFees() {
    const invalid = ["purchase", "cash", ...Object.keys(feeLabels)].find(
      (key) => !fields[key].validity.valid,
    );
    $("#feeFigures").hidden = !!invalid;
    $("#feeHelpError").hidden = !invalid;
    if (invalid) {
      $("#feeHelpError").textContent =
        `Check “${fieldTitle(fields[invalid]).textContent}” in the calculator to see your comparison.`;
      return;
    }
    const included = financing(false);
    const extra = financing(true);
    const { purchase, cash, fees } = included;
    const separate = fields.separateFees.checked;
    const table = $("#feeComparison");
    table.dataset.choice = separate ? "checked" : "unchecked";
    table.querySelector("tbody").innerHTML = [
      ["Down payment", "deposit"],
      ["Buying fees", "fees"],
      ["Cash needed", "paid"],
      ["Mortgage", "principal"],
    ]
      .map(
        ([label, key]) =>
          `<tr><th scope="row">${label}</th><td>${money(included[key])}</td><td>${money(extra[key])}</td></tr>`,
      )
      .join("");
    const difference = extra.paid - included.paid;
    $("#feeDifference").textContent =
      `Currently ${separate ? "checked" : "unchecked"}. ` +
      (cash < fees
        ? `Even unchecked, your ${money(cash)} falls ${money(fees - cash)} short of the fees. The unchecked estimate assumes you cover that gap and borrow the full price.`
        : difference > 0
          ? `Checking the box means paying ${money(difference)} more upfront and borrowing ${money(difference)} less.`
          : "Both options require the same amount of cash and borrowing.");
    $("#feeBasis").textContent =
      `Based on ${money(purchase)} including mandatory extras.`;
    $("#feeBreakdown").innerHTML =
      Object.entries(feeLabels)
        .map(
          ([key, label]) =>
            `<dt>${label} · ${value(key)}%</dt><dd>${money((purchase * value(key)) / 100)}</dd>`,
        )
        .join("") + `<dt>Total fees</dt><dd>${money(fees)}</dd>`;
  }

  function update(event) {
    if (event?.target.matches(".loanRates input"))
      overrides.add(event.target.id);
    $("#resetRates").hidden = !overrides.size;
    $("#resetRates").textContent = market ? "Use market rates" : "Reset rates";
    const estimated = estimatedDues != null && value("dues") === estimatedDues;
    $("#duesNote").hidden = !estimated;
    const separate = fields.separateFees.checked;
    const { purchase, cash, fees, deposit, principal, paid } =
      financing(separate);
    const share = (principal / purchase) * 100;
    const validShare = Number.isFinite(share) && share >= 0 && share <= 100;
    const rates = market?.bands.find(
      (b) => (validShare ? share : 100) <= b.maxShare,
    );
    for (const years of mortgageTerms) {
      const field = fields["interest" + years];
      if (!overrides.has(field.id))
        field.value = (rates?.[years] ?? 4).toFixed(2);
    }
    $("#rateNote").textContent = validShare
      ? `${share.toFixed(1)}% financed · ` +
        (overrides.size
          ? "Edited rates stay fixed until reset."
          : rates
            ? `10 and 20 years use the ${rates.maxShare}% band. The 30-year rate is a separate benchmark.`
            : "Illustrative rates. Enter your lender’s rates.")
      : "";

    const preview = $("#detailEstimate");
    const invalid = Object.values(fields).find(
      (input) => !input.validity.valid,
    );
    $("#loanError").hidden = !invalid;
    $("#loanResults").hidden = !!invalid;
    if (invalid) {
      $("#loanError").textContent =
        fieldTitle(invalid).textContent + " · " + invalid.validationMessage;
      $("#feeTotal").textContent = "Check values";
      $("#cashNote").textContent = "";
      if (preview) {
        preview.textContent =
          "Check the mortgage inputs to see payments. " +
          $("#loanError").textContent;
      }
      return;
    }
    $("#principal").textContent = money(principal);
    $("#feeTotal").textContent = money(fees);
    $("#cashNote").textContent =
      !separate && cash < fees
        ? `Another ${money(fees - cash)} needed to cover fees. Payments assume the full price is financed.`
        : `${money(deposit)} down + ${money(fees)} fees = ${money(paid)} upfront.`;
    const income = (value("income1") || 0) + (value("income2") || 0);
    const dues = value("dues");
    const known = Number.isFinite(dues);
    const rows = mortgageTerms.map((years) => {
      const payment = monthlyPayment(
        principal,
        value("interest" + years),
        years,
      );
      const total = payment + (known ? dues : 0);
      const share = income ? ((100 * total) / income).toFixed(1) + "%" : "—";
      return `<tr><th scope="row">${years} yr<small>${value("interest" + years)}%</small></th><td>${money(payment)}</td>
        <td>${known ? money(total) : "—"}</td><td>${share}</td></tr>`;
    });
    $("#mortgage tbody").innerHTML = rows.join("");
    $("#incomeNote").textContent = [
      estimated
        ? "Includes estimated Hausgeld."
        : known
          ? ""
          : "Hausgeld is unknown and excluded.",
      income
        ? `${known ? "Mortgage and Hausgeld" : "Mortgage"} as a share of ${money(income)} monthly take-home pay.`
        : "Enter net pay to see the income share.",
    ]
      .join(" ")
      .trim();

    if (preview) {
      preview.innerHTML =
        (purchase !== price(home)
          ? amount("Your offer incl. extras", purchase)
          : "") +
        amount("Estimated buying fees", Math.round(fees)) +
        amount("Total incl. buying fees", Math.round(purchase + fees), "sum") +
        '<p class="upfront"></p>' +
        '<div class="loanSummary">' +
        '<div class="row loanPrincipal"><span>Loan amount</span><strong>' +
        money(principal) +
        "</strong></div>" +
        '<div class="row monthlyCosts"><b>Monthly payments</b><span></span></div>' +
        '<p class="estimateNote"></p></div>';
      preview.querySelector(".upfront").textContent =
        $("#cashNote").textContent;
      preview.querySelector(".monthlyCosts span").textContent = known
        ? `${estimated ? "Est. " : ""}Hausgeld ${money(dues)}`
        : "Hausgeld unknown";
      const note = preview.querySelector(".estimateNote");
      note.before($("#loanResults table").cloneNode(true));
      note.textContent =
        $("#incomeNote").textContent +
        (!market && !overrides.size ? " Interest rates are illustrative." : "");
    }
  }

  resetHousehold();
  $("#modal").addEventListener("click", (event) => {
    if (!event.target.closest("#estimate")) return;
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener("input", update);
  $("#resetRates").onclick = () => {
    overrides.clear();
    update();
  };
  $("#explainFees").onclick = () => {
    explainFees();
    showMetro($("#feeMetro"), "separateFees");
    feeHelp.showModal();
    feeHelp.scrollTop = 0;
  };
  for (const layer of [dialog, feeHelp, fieldHelp]) {
    // Keep the gallery’s arrow-key shortcuts out of the calculator dialogs.
    layer.addEventListener("keydown", (event) => event.stopPropagation());
    const close = layer.querySelector(".mapClose");
    close.innerHTML = icon("close");
    close.onclick = () => layer.close();
  }
  dialog.querySelector(".loanFoot button").onclick = () => {
    resetHousehold();
    resetHome();
    dialog.scrollTop = 0;
  };
  return (offer) => {
    if (home !== offer) {
      home = offer;
      $("#loanHome").textContent = home.town + " · " + home.title;
      resetHome();
    } else {
      update();
    }
  };
}
const showPurchaseEstimate = setupMortgage();
