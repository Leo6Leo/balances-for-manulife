// Made-up sample data shaped like sessionStorage["persist:root"] on the Manulife portal (for local UI testing).
(function () {
  const lim = (codes, avail, max, start, end, n, unit, extra = {}) => ({ availableBalance: avail, maxAmount: max, availableOccurrences: 0, maxOccurrences: 0,
    startDate: start, endDate: end, timePeriod: n, timePeriodUnit: unit, unitType: "PAID", services: codes.map((c) => ({ internalWebCode: c })), ...extra });
  const Y = "2026-01-01T12:00:00Z", E = "2026-12-31T11:59:59Z", R0 = "2024-12-02T00:00:00Z", R1 = "2026-12-01T00:00:00Z";
  const benefits = { memberBalances: { data: {
    health: { 0: { hasCoverage: true, queryMetadata: { asOfDateUtc: "2026-12-01T14:00:28Z" }, limits: [
      lim(["NTINA"], 400, 400, Y, E, 1, "CALENDAR_YEAR"),
      lim(["CCINV", "MFINV", "PCINV", "PYINV", "PAINV", "SOINV"], 1500, 1500, Y, E, 1, "CALENDAR_YEAR"),
      lim(["MSINV", "MSSQV"], 0, 600, Y, E, 1, "CALENDAR_YEAR"),
      lim(["ACINV", "ACLSR", "ACSQV"], 150, 600, Y, E, 1, "CALENDAR_YEAR"),
      lim(["PHINV"], 600, 600, Y, E, 1, "CALENDAR_YEAR"),
      lim(["ACINV"], 0, 0, "0001-01-01", "0001-01-01", 0, "NONE", { unitType: "NONE" }),
    ] } },
    dental: { 0: { hasCoverage: true, queryMetadata: { asOfDateUtc: "2026-12-01T14:00:28Z" },
      serviceMaximums: { limits: [
        { limitType: "CY", maxAmount: 2000, availableBalance: 2000, startDate: "2026-01-01", endDate: "2026-12-31", services: ["Diag", "Prev", "Brest", "Endo", "Perio"].map((c) => ({ internalWebCode: c })) },
        { limitType: "CY", maxAmount: 2000, availableBalance: 1200, startDate: "2026-01-01", endDate: "2026-12-31", services: ["MPDent", "MRest", "MPBrid"].map((c) => ({ internalWebCode: c })) } ] },
      frequencies: { frequenciesAndEligibility: [
        { procedure: { description: "Recall exams" }, coveredUnderService: { description: "Diagnostic" }, numberPerUnitOfTime: 2, numberEveryUnitOfTime: 1, unitOfTime: "YEAR", nextEligible: "2026-12-01" },
        { procedure: { description: "Full-mouth x-rays" }, coveredUnderService: { description: "Diagnostic" }, numberPerUnitOfTime: 1, numberEveryUnitOfTime: 2, unitOfTime: "YEAR", nextEligible: "2027-03-15" } ] } } },
    vision: { 0: { hasCoverage: true, queryMetadata: { asOfDateUtc: "2026-12-01T14:00:28Z" }, limits: [
      lim(["VisTr"], 250, 250, "0001-01-01", "0001-01-01", 1, "LIFETIME"),
      lim(["Conta", "Frame", "FrmRp", "GlsRp", "Glass", "Laser"], 0, 400, R0, R1, 24, "CONSECUTIVE_MONTH"),
      lim(["EyeEx"], 0, 0, R0, R1, 24, "CONSECUTIVE_MONTH", { maxOccurrences: 1, availableOccurrences: 0 }) ] } },
  } }, hcsaWellnessBalances: { data: { hcsa: { hasCoverage: false }, wellness: { hasCoverage: false } } } };
  const md = {
    "pm-balancesservicecodes-health.NTINA": "Naturopath Initial", "pm-balancesservicecodes-health.CCINV": "Clinical Counsellor Initial",
    "pm-balancesservicecodes-health.MFINV": "Marriage/Family Therapist Initial", "pm-balancesservicecodes-health.PCINV": "Psychotherapist Initial",
    "pm-balancesservicecodes-health.PYINV": "Psychologist Initial", "pm-balancesservicecodes-health.PAINV": "Psychoanalyst Initial",
    "pm-balancesservicecodes-health.SOINV": "Social Worker Initial", "pm-balancesservicecodes-health.MSINV": "Massage Therapist Initial",
    "pm-balancesservicecodes-health.MSSQV": "Massage Therapist Subsequent", "pm-balancesservicecodes-health.ACINV": "Acupuncturist Initial",
    "pm-balancesservicecodes-health.ACLSR": "Acupuncturist Laser Therapy", "pm-balancesservicecodes-health.ACSQV": "Acupuncturist Subsequent",
    "pm-balancesservicecodes-health.PHINV": "Physiotherapist Initial",
    ...Object.fromEntries([["naturopath", "Naturopath"], ["clinicalCounsellor", "Clinical Counsellor"], ["mft", "Marriage Family Therapist"],
      ["psychotherapist", "Psychotherapist"], ["psychologist", "Psychologist"], ["psychoanalyst", "Psychoanalyst"], ["socialWorker", "Social Worker"],
      ["massageTherapist", "Massage Therapist"], ["acupuncturist", "Acupuncturist"], ["physiotherapist", "Physiotherapist"]].map(([k, v]) => ["pm-balancesservicecategory-health." + k, v])),
    ...Object.fromEntries([["diag", "Diagnostic Procedures"], ["prev", "Preventive Procedures"], ["brest", "Basic Restorative"], ["endo", "Endodontics"],
      ["perio", "Periodontics"], ["mpdent", "Dentures"], ["mrest", "Major Restorative"], ["mpbrid", "Bridges"]].map(([k, v]) => ["pm-balancesservicecategory-dental." + k, v])),
    ...Object.fromEntries([["vistr", "Visual Training"], ["conta", "Contact Lenses"], ["frame", "Frames"], ["frmrp", "Frames Repair"], ["glsrp", "Glasses Repair"],
      ["glass", "Glasses"], ["laser", "Laser Surgery"], ["eyeex", "Eye Exams"]].map(([k, v]) => ["pm-balancesservicecategory-vision." + k, v])),
  };
  const root = { benefits: JSON.stringify(benefits), aemContent: JSON.stringify({ memberExperience: { data: md } }) };
  sessionStorage.setItem("persist:root", JSON.stringify(root));
})();
