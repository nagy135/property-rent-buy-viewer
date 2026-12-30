// Each route uses the same price, cash and monthly payments as the calculator.
function drawMoneyMetro(target, topic, values) {
  const YEARS = mortgageTerms;
  const trim = (n, d = 1) => String(+n.toFixed(d));
  const eur = (n) =>
    n >= 1e7
      ? "€" + trim(n / 1e6) + "m"
      : "€" + Math.round(n).toLocaleString("en-US");
  // Short amounts for tight labels inside drawings.
  const short = (n) =>
    n >= 999500
      ? "€" + trim(n / 1e6, 2) + "m"
      : n >= 9995
        ? "€" + Math.round(n / 1e3) + "k"
        : eur(n);
  const pct = (n, d = 2) => trim(n, d) + "%";
  const ratio = (a, b) => (b > 0 ? a / b : 0);
  const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const FEES = {
    transferTax: "Transfer tax",
    registry: "Notary and registry",
    broker: "Buyer commission",
  };

  const m = { ...values };
  m.income = m.income1 + m.income2;
  m.gap = m.separate ? 0 : Math.max(0, m.fees - m.cash);
  m.term = Object.fromEntries(
    YEARS.map((years) => {
      const rate = m["interest" + years];
      const months = years * 12;
      const r = rate / 1200;
      const payment = monthlyPayment(m.principal, rate, years);
      return [
        years,
        {
          years,
          rate,
          months,
          payment,
          interest: Math.max(0, payment * months - m.principal),
          // Fraction of the loan still owed after k monthly payments.
          left: (k) =>
            r
              ? Math.expm1(-(months - k) * Math.log1p(r)) /
                Math.expm1(-months * Math.log1p(r))
              : 1 - k / months,
        },
      ];
    }),
  );
  m.housing = m.term[30].payment + m.dues;
  /* drawing helpers */
  const svg = (h, body) =>
    `<svg viewBox="0 0 320 ${h}" role="img" focusable="false">${body}</svg>`;
  const text = (x, y, s, cls = "", anchor = "middle") =>
    `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
  const rect = (x, y, w, h, cls, r = 0) =>
    `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" class="${cls}"/>`;
  const circle = (x, y, r, cls) =>
    `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
  const path = (d, cls) => `<path d="${d}" class="${cls}"/>`;
  const key = (...items) =>
    `<div class="metro-key">${items
      .filter(Boolean)
      .map(
        ([tone, label, amount]) =>
          `<span><i class="metro-k-${tone}"></i>${label} <b>${amount}</b></span>`,
      )
      .join("")}</div>`;
  const note = (title, copy) => `<p><b>${title}</b> ${copy}</p>`;

  const map = (body, h = 200) =>
    svg(
      h,
      rect(0, 0, 320, h, "metro-pale", 14) +
        path(
          `M-10 ${h * 0.7}L80 ${h * 0.25}V-5M330 ${h * 0.3}L230 ${h * 0.82}V${h + 5}M0 ${h * 0.5}H320`,
          "metro-map",
        ) +
        body,
    );
  const track = (d, tone = "green", w = 9, flow = true) =>
    `<path d="${d}" class="metro-track metro-s${tone === "warm" ? "w" : "g"}" stroke-width="${w}"/>` +
    (flow && w >= 5 ? path(d, "metro-flow") : "");
  const closed = (d) => path(d, "metro-closed");
  const stop = (x, y, r = 8) => circle(x, y, r, "metro-stop");
  const lines = (x, y, name, amount, anchor = "middle") =>
    text(x, y, name, "metro-m", anchor) + text(x, y + 17, amount, "", anchor);
  const sign = (mark, copy, amount = "") =>
    `<div class="metro-sign"><i>${mark}</i>${copy}${amount ? `<b>${amount}</b>` : ""}</div>`;
  const weight = (n, max) => Math.max(3.5, 15 * clamp(ratio(n, max)));

  function feeMap(m, name, due, title, copy) {
    const stops = [
      ["Offer", 50, 44],
      ["Notary", 160, 44],
      ["Agent", 270, 44],
      ["Tax office", 270, 134],
      ["Keys", 160, 134],
      ["Registry", 50, 134],
    ];
    return (
      sign("1×", FEES[name], eur((m.purchase * m[name]) / 100)) +
      map(
        track("M50 44H280Q302 44 302 66V112Q302 134 280 134H50", "green", 9) +
          stops
            .map(([label, x, y]) => {
              const on = due.includes(label);
              return (
                (on
                  ? circle(x, y, 19, "metro-warm metro-pulse") +
                    circle(x, y, 14, "metro-warm")
                  : "") +
                stop(x, y, on ? 8 : 7) +
                text(x, y + 31, label, on ? "" : "metro-m") +
                (on
                  ? text(x, y + 47, m[name] ? "Fee" : "No fee", "metro-tw")
                  : "")
              );
            })
            .join(""),
      ) +
      note(
        title,
        copy +
          " This is an example route. Check each invoice for its due date.",
      )
    );
  }

  const metro = {
    cash(m) {
      const max = Math.max(m.fees, m.deposit);
      const fee = m.separate ? "M42 48H196" : "M42 100H84L128 52H196";
      return (
        sign("1×", "Paid when you buy", eur(m.paid)) +
        map(
          (m.fees ? track(fee, "warm", weight(m.fees, max)) : closed(fee)) +
            (m.deposit
              ? track(
                  m.separate ? "M42 142H196" : "M42 100H84L128 148H196",
                  "green",
                  weight(m.deposit, max),
                )
              : closed(m.separate ? "M42 142H196" : "M42 100H84L128 148H196")) +
            (m.separate
              ? stop(42, 48) +
                stop(42, 142) +
                text(16, 30, "Other savings", "metro-m", "start") +
                lines(16, 168, "Your cash", short(m.cash), "start")
              : stop(42, 100, 10) +
                lines(16, 128, "Your cash", short(m.cash), "start")) +
            stop(204, m.separate ? 48 : 52) +
            lines(
              222,
              m.separate ? 46 : 50,
              "Buying fees",
              short(m.fees),
              "start",
            ) +
            stop(204, m.separate ? 142 : 148) +
            lines(
              222,
              m.separate ? 140 : 146,
              "Down payment",
              short(m.deposit),
              "start",
            ),
        ) +
        note(
          m.separate ? "Two separate routes." : "First stop, fees.",
          m.cash > m.paid
            ? `${eur(m.cash - m.paid)} of your cash stays unused.`
            : m.gap
              ? `Your cash runs out before the fees are covered. Another ${eur(m.gap)} is needed.`
              : m.separate
                ? "Your cash travels straight to the down payment. Other savings pay the fees."
                : "Whatever remains travels on to your down payment. A thicker line carries more money.",
        )
      );
    },
    purchase(m) {
      const home = m.purchase - m.extra;
      const max = Math.max(home, m.extra);
      const side = "M40 126H92L128 86H214";
      return (
        sign("1×", "To the seller", eur(m.purchase)) +
        map(
          (m.extra ? track(side, "warm", weight(m.extra, max)) : closed(side)) +
            (home
              ? track("M40 46H92L128 86H214", "green", weight(home, max))
              : closed("M40 46H92L128 86H214")) +
            closed("M40 178H214") +
            stop(40, 46) +
            text(58, 32, `Home ${short(home)}`, "", "start") +
            stop(40, 126) +
            text(
              20,
              150,
              m.extra ? `Extras ${short(m.extra)}` : "No extras",
              m.extra ? "" : "metro-m",
              "start",
            ) +
            stop(222, 86, 12) +
            lines(242, 83, "Seller", short(m.purchase), "start") +
            stop(222, 178, 6) +
            lines(242, 172, "Fees", short(m.fees), "start"),
        ) +
        note(
          "Two fares, one destination.",
          "Enter the home and required extras together. Buying fees run on their own line, so leave them out.",
        )
      );
    },
    separateFees(m) {
      const off = "M44 142H206",
        on = "M44 48H88L166 142H206";
      const fee = m.separate ? off : on;
      return (
        sign(
          m.separate ? "✓" : "–",
          m.separate ? "Checked · separate lines" : "Unchecked · shared line",
        ) +
        map(
          closed(m.separate ? on : off) +
            (m.fees ? track(fee, "warm", 9) : closed(fee)) +
            (m.deposit
              ? track("M44 48H206", "green", 9)
              : closed("M44 48H206")) +
            stop(44, 48, 10) +
            lines(16, 76, "This cash", short(m.cash), "start") +
            stop(44, 142, 10) +
            lines(
              16,
              170,
              "Other savings",
              m.separate
                ? short(m.fees)
                : m.gap
                  ? short(m.gap) + " short"
                  : "Not used",
              "start",
            ) +
            stop(208, 48) +
            lines(224, 46, "Down payment", short(m.deposit), "start") +
            stop(208, 142) +
            lines(224, 140, "Fees", short(m.fees), "start"),
        ) +
        note(
          "The checkbox switches the fee track.",
          m.gap
            ? `You need another ${eur(m.gap)} to cover the fees.`
            : m.separate
              ? "Fees now start from other savings, so this cash stays on the down payment line."
              : "Fees now branch off this cash. Checking the box sends them from other savings.",
        )
      );
    },
    income1(m) {
      const left = m.income - m.housing;
      return (
        sign("↻", "Circle line, every month") +
        map(
          track(
            "M62 34H258Q286 34 286 62V108Q286 136 258 136H62Q34 136 34 108V62Q34 34 62 34Z",
            "green",
            9,
          ) +
            stop(160, 34, 11) +
            lines(
              160,
              64,
              "Payday · Net pay 1",
              m.income1 ? "+ " + eur(m.income1) : "Not entered",
            ) +
            (m.income2
              ? text(160, 103, `Net pay 2 adds ${short(m.income2)}`, "metro-m")
              : "") +
            stop(238, 136) +
            lines(238, 163, "Housing", "− " + eur(m.housing)) +
            stop(82, 136) +
            lines(
              82,
              163,
              left < 0 && m.income ? "Short by" : "Left over",
              m.income ? eur(Math.abs(left)) : "Add pay",
            ),
        ) +
        note(
          "Your pay makes the same trip each month.",
          `Housing is the 30-year mortgage payment${m.dues ? " plus Hausgeld" : ""}. Other living costs are excluded.`,
        )
      );
    },
    income2(m) {
      const alone = m.income1 ? pct((m.housing / m.income1) * 100, 0) : "—";
      const both = m.income ? pct((m.housing / m.income) * 100, 0) : "—";
      const max = Math.max(m.income1, m.income2);
      const a = "M36 44H76L118 96H148",
        b = "M36 148H76L118 96H148";
      return (
        sign("↻", "Two lines, one household", m.income ? eur(m.income) : "") +
        map(
          (m.income1 ? track(a, "green", weight(m.income1, max)) : closed(a)) +
            (m.income2 ? track(b, "warm", weight(m.income2, max)) : closed(b)) +
            track("M148 96H272", "green", 9) +
            stop(36, 44) +
            text(
              52,
              28,
              `Pay 1 · ${m.income1 ? short(m.income1) : "blank"}`,
              "",
              "start",
            ) +
            stop(36, 148) +
            text(
              20,
              178,
              `Pay 2 · ${m.income2 ? short(m.income2) : "blank"}`,
              m.income2 ? "" : "metro-m",
              "start",
            ) +
            stop(152, 96, 12) +
            text(166, 70, "Together", "metro-m") +
            stop(272, 96) +
            lines(262, 124, "Housing", eur(m.housing)),
        ) +
        key(
          ["green", "Pay 1 alone", alone],
          m.income2 && ["warm", "With pay 2", both],
        ) +
        note(
          m.income2 ? "A second line joins." : "This line can stay closed.",
          "This compares the same 30-year payment and any Hausgeld against one income and both incomes.",
        )
      );
    },
    dues(m) {
      return (
        sign("↻", "Hausgeld, every month", eur(m.dues)) +
        map(
          track("M30 62H206", "green", 9) +
            stop(30, 62) +
            path("M210 48V76", "metro-none metro-o") +
            stop(210, 62) +
            text(22, 40, "Mortgage", "", "start") +
            text(228, 60, "Last stop", "", "start") +
            text(228, 77, "loan repaid", "metro-m", "start") +
            (m.dues ? track("M30 138H284", "warm", 9) : closed("M30 138H284")) +
            stop(30, 138) +
            `<path d="M280 124l16 14l-16 14" class="metro-track metro-sw" stroke-width="7"/>` +
            text(22, 116, "Hausgeld", "", "start") +
            text(
              22,
              170,
              "Runs for as long as you own the flat",
              "metro-m",
              "start",
            ),
        ) +
        note(
          "This line has no final stop.",
          "The mortgage ends once you repay it. Shared building costs continue, and the amount can change.",
        )
      );
    },
    interest(m) {
      const top = Math.max(...YEARS.map((n) => m.term[n].payment));
      const row = (n, i) => {
        const t = m.term[n],
          y = 40 + i * 58,
          end = 26 + n * 8.9;
        return (
          text(18, y - 15, `${n} yr at ${pct(t.rate)}`, "", "start") +
          text(18, y + 22, `${eur(t.payment)} a month`, "metro-m", "start") +
          text(304, y - 15, `${short(t.interest)} interest`, "", "end") +
          track(`M26 ${y}H${end}`, "green", weight(t.payment, top)) +
          stop(26, y, 6) +
          stop(end, y)
        );
      };
      return (
        sign("%", "Three routes to debt-free") +
        map(YEARS.map(row).join("")) +
        note(
          "Longer lines take more years.",
          "Thicker lines have higher monthly payments. A shorter route usually means less interest overall.",
        )
      );
    },
    transferTax: (m) =>
      feeMap(
        m,
        "transferTax",
        ["Tax office"],
        "One payment to the tax office.",
        "The transfer tax is a one-time cost based on the property price.",
      ),
    registry: (m) =>
      feeMap(
        m,
        "registry",
        ["Notary", "Registry"],
        "Two stops, one input.",
        "The notary handles the sale contract. The registry records you as the owner.",
      ),
    broker: (m) =>
      feeMap(
        m,
        "broker",
        ["Agent"],
        m.broker
          ? "The agent receives this fee."
          : "This stop is free for you.",
        m.broker
          ? "Check the agent’s agreement for the exact amount and due date."
          : "Confirm that no buyer commission applies.",
      ),
  };
  for (const years of YEARS)
    metro["interest" + years] = (m) => {
      const t = m.term[years];
      const at = range(6).map((i) => ({
        year: (years / 5) * i,
        x: 34 + i * 50,
        y: 66 + i * 14,
        left: clamp(t.left((t.months * i) / 5)),
      }));
      const half = t.left(t.months / 2) * m.principal;
      return (
        sign("↻", `${t.months} monthly stops at ${pct(t.rate)}`) +
        map(
          track(`M34 66L284 136`, "green", 7) +
            at
              .map(({ year, x, y, left }, i) => {
                const r = 6 + 15 * Math.sqrt(m.principal ? left : 0);
                return (
                  circle(
                    x,
                    y,
                    r,
                    i === 5 ? "metro-green metro-o" : "metro-glow metro-o",
                  ) +
                  text(x, y - r - 7, short(left * m.principal)) +
                  text(x, 190, i ? year : "Now", "metro-m")
                );
              })
              .join("") +
            text(286, 174, "Year", "metro-m"),
        ) +
        note(
          m.principal
            ? `Halfway through, you still owe ${eur(half)}.`
            : "You’re already at the last stop.",
          m.principal
            ? "Each circle shows the remaining loan." +
                (t.rate
                  ? " It shrinks slowly at first because early payments include more interest."
                  : " At 0%, it falls by the same amount each month.")
            : "With nothing borrowed, there is no debt or interest.",
        )
      );
    };

  target.innerHTML = metro[topic](m);
  const diagram = target.querySelector("svg");
  diagram.setAttribute(
    "aria-label",
    [...diagram.querySelectorAll("text")]
      .map((el) => el.textContent)
      .join(" · "),
  );
}
