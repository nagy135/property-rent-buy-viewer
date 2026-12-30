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

function setupMortgage() {
  const dialog = $("#mortgage");
  const defaults = JSON.parse($("#loanDefaults").textContent);
  const fields = Object.fromEntries(
    all("#mortgage input").map((input) => [input.id, input]),
  );
  const value = (key) => fields[key].valueAsNumber;
  const money = (n) => eur(Math.round(n));
  let home;

  function resetHousehold() {
    fields.cash.value = defaults.cash ?? 0;
    fields.income1.value = defaults.income1 ?? "";
    fields.income2.value = defaults.income2 ?? "";
    fields.interest.value = fields.interest.defaultValue;
    fields.registry.value = fields.registry.defaultValue;
    fields.transferTax.value = data.viewer.transferTaxPct ?? "";
    fields.separateFees.checked = false;
  }

  function resetHome() {
    fields.purchase.value = price(home);
    fields.dues.value = home.hausgeld ?? "";
    fields.broker.value = commissionRate(home.commission) ?? "";
    $("#commissionNote").textContent =
      "Listing · " + (home.commission || "Not stated");
    $("#loanFees").open =
      !fields.broker.value ||
      !fields.transferTax.value ||
      /confirm/i.test(home.commission);
    update();
  }

  function update() {
    const invalid = Object.values(fields).find(
      (input) => !input.validity.valid,
    );
    $("#loanError").hidden = !invalid;
    $("#loanResults").hidden = !!invalid;
    if (invalid) {
      $("#loanError").textContent =
        invalid.labels[0].textContent + " · " + invalid.validationMessage;
      $("#feeTotal").textContent = "Check values";
      $("#cashNote").textContent = "";
      return;
    }
    const purchase = value("purchase");
    const fees =
      (purchase *
        (value("transferTax") + value("registry") + value("broker"))) /
      100;
    const cash = value("cash");
    const separate = fields.separateFees.checked;
    const deposit = Math.min(
      purchase,
      Math.max(0, cash - (separate ? 0 : fees)),
    );
    const principal = purchase - deposit;
    const paid = deposit + fees;
    $("#principal").textContent = money(principal);
    $("#feeTotal").textContent = money(fees);
    $("#cashNote").textContent =
      !separate && cash < fees
        ? `Another ${money(fees - cash)} needed to cover fees. Payments assume the full price is financed.`
        : `${money(deposit)} down + ${money(fees)} fees = ${money(paid)} upfront.`;
    const income = (value("income1") || 0) + (value("income2") || 0);
    const dues = value("dues");
    const known = Number.isFinite(dues);
    const rows = [30, 20, 10].map((years) => {
      const payment = monthlyPayment(principal, value("interest"), years);
      const total = payment + (known ? dues : 0);
      const share = income ? ((100 * total) / income).toFixed(1) + "%" : "—";
      return `<tr><th scope="row">${years} yr</th><td>${money(payment)}</td>
        <td>${known ? money(total) : "—"}</td><td>${share}</td></tr>`;
    });
    $("#mortgage tbody").innerHTML = rows.join("");
    $("#incomeNote").textContent = [
      known ? "" : "Hausgeld is unknown and excluded.",
      income
        ? `${known ? "Mortgage and Hausgeld" : "Mortgage"} as a share of ${money(income)} monthly take-home pay.`
        : "Enter net pay to see the income share.",
    ]
      .join(" ")
      .trim();
  }

  resetHousehold();
  $("#modal").addEventListener("click", (event) => {
    if (!event.target.closest("#estimate")) return;
    if (home !== selected) {
      home = selected;
      $("#loanHome").textContent = home.town + " · " + home.title;
      resetHome();
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.addEventListener("input", update);
  // Keep the gallery's arrow-key shortcuts out of numeric inputs.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  const close = dialog.querySelector(".mapClose");
  close.innerHTML = icon("close");
  close.onclick = () => dialog.close();
  dialog.querySelector(".loanFoot button").onclick = () => {
    resetHousehold();
    resetHome();
    dialog.scrollTop = 0;
  };
}
setupMortgage();
