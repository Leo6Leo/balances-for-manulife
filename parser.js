// Reads the Manulife member portal's redux-persist store (sessionStorage["persist:root"])
// and normalizes coverage & balances into a flat, display-friendly structure.
// Runs in the content script, which shares sessionStorage with the page.
var MLB = globalThis.MLB || (globalThis.MLB = {});

(function () {
  const NO_DATE_YEAR = 1900; // "0001-01-01" style placeholders mean "no end date"

  function parseJSON(s) {
    try { return typeof s === "string" ? JSON.parse(s) : s; } catch { return null; }
  }

  // Keep only the calendar date to avoid time-zone shifts ("2026-12-31T11:59:59Z" -> 2026-12-31).
  function toISODate(v) {
    if (!v || typeof v !== "string") return null;
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m || Number(m[1]) < NO_DATE_YEAR) return null;
    return `${m[1]}-${m[2]}-${m[3]}`;
  }

  function periodLabel(n, unit) {
    const u = String(unit || "").toUpperCase();
    if (u === "CALENDAR_YEAR") return n > 1 ? `Every ${n} calendar years` : "Calendar year";
    if (u === "BENEFIT_YEAR") return "Benefit year";
    if (u === "LIFETIME") return "Lifetime";
    if (u === "CONSECUTIVE_MONTH") return `Rolling ${n} months`;
    if (u.includes("MONTH")) return `${n} months`;
    if (u.includes("YEAR")) return n > 1 ? `Every ${n} years` : "Yearly";
    return null;
  }

  // Look up a friendly label from the portal's AEM content map, e.g.
  // "pm-balancesservicecategory-vision.conta" -> "Contact Lenses"
  function makeLabeler(aem) {
    const md = aem?.memberExperience?.data || {};
    const byPrefix = (prefix) => {
      const out = {};
      for (const k in md) if (k.startsWith(prefix + ".")) out[k.slice(prefix.length + 1).toLowerCase()] = md[k];
      return out;
    };
    return {
      healthCodes: byPrefix("pm-balancesservicecodes-health"),
      healthCats: Object.values(byPrefix("pm-balancesservicecategory-health")),
      vision: byPrefix("pm-balancesservicecategory-vision"),
      dental: byPrefix("pm-balancesservicecategory-dental"),
    };
  }

  function uniq(arr) { return [...new Set(arr.filter(Boolean))]; }

  // Health limits list raw codes (ACINV, ACSQV...). Map each to its service name, then to
  // the provider category it belongs to ("Acupuncturist Initial" -> "Acupuncturist").
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, "");

  function shortList(names, n = 3) {
    return names.length > n ? `${names.slice(0, n - 1).join(", ")} + ${names.length - (n - 1)} more` : names.join(" / ");
  }

  function healthName(services, L) {
    const names = uniq(services.map((s) => L.healthCodes[String(s.internalWebCode).toLowerCase()]));
    const cats = uniq(names.map((n) =>
      L.healthCats.filter((c) => norm(n).startsWith(norm(c)))
        .sort((a, b) => b.length - a.length)[0] || n));
    return {
      name: shortList(cats) || services.map((s) => s.internalWebCode).join(", "),
      services: cats.length > 1 ? cats : names,
    };
  }

  function codeNames(services, map) {
    return uniq(services.map((s) => map[String(s.internalWebCode).toLowerCase()] || s.internalWebCode));
  }

  function patientLabel(key) {
    return key === "0" ? "You" : `Dependent ${key}`;
  }

  function limitItem({ category, patient, name, services, l, start, end, period }) {
    const isVisits = (l.maxOccurrences || 0) > 0 && !(l.maxAmount > 0);
    const max = isVisits ? l.maxOccurrences : Number(l.maxAmount) || 0;
    const remaining = isVisits ? Number(l.availableOccurrences) || 0 : Number(l.availableBalance) || 0;
    // A rolling window (e.g. 24 consecutive months) is a look-back ending "today": it never
    // expires; each claim frees up again N months after it was made.
    const rolling = String(l.timePeriodUnit || "").toUpperCase() === "CONSECUTIVE_MONTH";
    return {
      category, patient, name, services,
      unit: isVisits ? "visits" : "amount",
      max, remaining, used: Math.max(0, max - remaining),
      start: rolling ? null : start ?? toISODate(l.startDate),
      end: rolling ? null : end ?? toISODate(l.endDate),
      rollingMonths: rolling ? Number(l.timePeriod) || null : null,
      period: period ?? periodLabel(l.timePeriod, l.timePeriodUnit),
    };
  }

  function parseHealth(byPatient, L, items) {
    for (const pk in byPatient || {}) {
      const p = byPatient[pk];
      if (!p?.hasCoverage) continue;
      for (const l of p.limits || []) {
        if (String(l.unitType).toUpperCase() === "NONE") continue; // per-visit R&C rules, no balance
        const { name, services } = healthName(l.services || [], L);
        items.push(limitItem({ category: "Health", patient: patientLabel(pk), name, services, l }));
      }
    }
  }

  function parseVision(byPatient, L, items) {
    for (const pk in byPatient || {}) {
      const p = byPatient[pk];
      if (!p?.hasCoverage) continue;
      for (const l of p.limits || []) {
        if (String(l.unitType).toUpperCase() === "NONE") continue;
        const services = codeNames(l.services || [], L.vision);
        const main = services.filter((s) => !/repair/i.test(s));
        const name = main.length > 4 ? shortList(main, 4) : main.join(", ") || services.join(", ");
        items.push(limitItem({ category: "Vision", patient: patientLabel(pk), name, services, l }));
      }
    }
  }

  function parseDental(byPatient, L, items, freqs) {
    for (const pk in byPatient || {}) {
      const p = byPatient[pk];
      if (!p?.hasCoverage) continue;
      for (const l of p.serviceMaximums?.limits || []) {
        const services = codeNames(l.services || [], L.dental);
        const lt = String(l.limitType || "").toUpperCase();
        const period = lt === "CY" ? "Calendar year" : lt === "LT" ? "Lifetime" : lt === "BY" ? "Benefit year" : null;
        let end = toISODate(l.endDate);
        if (!end && lt === "CY") end = `${new Date().getFullYear()}-12-31`;
        const name = shortList(services, 4);
        items.push(limitItem({ category: "Dental", patient: patientLabel(pk), name, services, l, end, period }));
      }
      for (const f of p.frequencies?.frequenciesAndEligibility || []) {
        if (f.isFrequencyServiceCovered === false) continue;
        const per = f.numberEveryUnitOfTime > 1 ? `${f.numberEveryUnitOfTime} ${String(f.unitOfTime).toLowerCase()}s` : String(f.unitOfTime).toLowerCase();
        freqs.push({
          patient: patientLabel(pk),
          name: f.procedure?.description || f.procedure?.code,
          group: f.coveredUnderService?.description || "",
          rule: f.isUnlimited ? "Unlimited" : `${f.numberPerUnitOfTime}× per ${per}`,
          nextEligible: toISODate(f.nextEligible),
        });
      }
    }
  }

  // HCSA / wellness spending accounts: shape varies by plan, so walk it and pick up any
  // object that carries a balance.
  function parseAccounts(hw, items) {
    const walk = (node, category, label) => {
      if (!node || typeof node !== "object") return;
      if (typeof node.availableBalance === "number" || typeof node.remainingBalance === "number") {
        const remaining = node.availableBalance ?? node.remainingBalance;
        const max = Number(node.maxAmount ?? node.totalAmount ?? node.annualMaximum ?? remaining) || 0;
        items.push({
          category, patient: "You", name: node.description || node.name || label, services: [],
          unit: "amount", max, remaining, used: Math.max(0, max - remaining),
          start: toISODate(node.startDate || node.benefitPeriodStartDate),
          end: toISODate(node.endDate || node.benefitPeriodEndDate || node.expiryDate),
          period: "Spending account",
        });
        return;
      }
      for (const k in node) walk(node[k], category, label);
    };
    const d = hw?.data || {};
    if (d.hcsa?.hasCoverage) walk(d.hcsa.allHcsa, "HCSA", "Health Care Spending Account");
    if (d.wellness?.hasCoverage) walk(d.wellness.allWellness, "Wellness", "Wellness Account");
  }

  MLB.extract = function extract(storage = globalThis.sessionStorage) {
    const root = parseJSON(storage?.getItem("persist:root"));
    if (!root) return { ok: false, reason: "Not signed in, or the portal has not loaded yet." };
    const benefits = parseJSON(root.benefits) || {};
    const aem = parseJSON(root.aemContent) || {};
    const data = benefits.memberBalances?.data;
    if (!data || !Object.keys(data).length) {
      return { ok: false, reason: "No balances loaded yet. Open the portal Home page and try again." };
    }
    const L = makeLabeler(aem);
    const items = [];
    const dentalFrequencies = [];
    parseHealth(data.health, L, items);
    parseDental(data.dental, L, items, dentalFrequencies);
    parseVision(data.vision, L, items);
    parseAccounts(benefits.hcsaWellnessBalances, items);

    // Before a plan is chosen (plan-selection page) the store holds empty shells. Treat that as
    // "no data" so the panel doesn't show $0 and the saved snapshot isn't overwritten.
    if (!items.length && !dentalFrequencies.length) {
      return { ok: false, reason: "No balances loaded yet. Choose your plan, open its Home page, and try again." };
    }

    const asOf = Object.values(data).map((c) => c?.[0]?.queryMetadata?.asOfDateUtc).filter(Boolean).sort().pop();
    return { ok: true, asOf: asOf || new Date().toISOString(), syncedAt: new Date().toISOString(), items, dentalFrequencies };
  };
})();
