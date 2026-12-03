import type { loadCaseBundle } from "@/lib/questionnaire/data";

export type CaseBundle = Awaited<ReturnType<typeof loadCaseBundle>>;

function s(v: unknown): string {
  if (v == null) return "";
  return String(v).trim();
}

function join(...parts: unknown[]) {
  return parts.map(s).filter(Boolean).join(" ").trim();
}

function cityStateZip(city: unknown, state: unknown, zip: unknown) {
  const left = [s(city), s(state)].filter(Boolean).join(", ");
  return [left, s(zip)].filter(Boolean).join(" ").trim();
}

function azResidency(years: unknown, months: unknown) {
  const y = years == null || years === "" ? null : Number(years);
  const m = months == null || months === "" ? null : Number(months);
  if (y == null && m == null) return "";
  const bits: string[] = [];
  if (y != null && Number.isFinite(y)) bits.push(`${y} year${y === 1 ? "" : "s"}`);
  if (m != null && Number.isFinite(m)) bits.push(`${m} month${m === 1 ? "" : "s"}`);
  return bits.join(", ");
}

function money(v: unknown) {
  if (v == null || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : s(v);
}

function ageFromDob(dob: string): string {
  if (!dob) return "";
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age >= 0 ? String(age) : "";
}

function bornBefore(dob: string, marriageDate: string): boolean {
  if (!dob || !marriageDate) return false;
  const child = new Date(dob);
  const married = new Date(marriageDate);
  if (Number.isNaN(child.getTime()) || Number.isNaN(married.getTime())) return false;
  return child.getTime() < married.getTime();
}

/** Normalize optional gender values from intake (may be absent). */
function normalizeGender(v: unknown): "male" | "female" | "" {
  const g = s(v).toLowerCase();
  if (!g) return "";
  if (g === "m" || g.startsWith("male") || g === "man" || g === "boy") return "male";
  if (g === "f" || g.startsWith("female") || g === "woman" || g === "girl") return "female";
  return "";
}

function last4(v: unknown): string {
  const raw = s(v).replace(/\D/g, "");
  if (!raw) return "";
  return raw.slice(-4);
}

function moneyNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function childPrimaryResidence(child: Record<string, unknown>) {
  const residences = [
    ...((child.child_residences as Array<Record<string, unknown>> | undefined) ?? []),
  ].sort((a, b) => s(a.start_date).localeCompare(s(b.start_date)));
  const current =
    residences.find((r) => r.is_primary_residence === true) ??
    residences[residences.length - 1] ??
    null;
  if (!current) {
    return { address: "", csz: "", length: "", livedWith: "", livedFrom: "", livedTo: "" };
  }
  const addressOf = (r: Record<string, unknown>) => s(r.street_address) || s(r.address);
  const address = addressOf(current);
  const csz = cityStateZip(current.city, current.state, current.zip);
  const atSameAddress = residences.filter(
    (r) => addressOf(r).toLowerCase() === address.toLowerCase()
  );
  const addressStart =
    atSameAddress.map((r) => s(r.start_date)).filter(Boolean).sort()[0] || s(current.start_date);
  const stillThere = atSameAddress.some((r) => !s(r.end_date));
  const addressEnd = stillThere ? "present" : s(current.end_date) || "present";
  return {
    address,
    csz,
    length: addressStart ? `${addressStart} – ${addressEnd}` : "",
    livedWith: s(current.lived_with),
    livedFrom: s(current.start_date),
    livedTo: s(current.end_date) || "present",
  };
}

/** Normalized values used to fill Arizona AcroForm captions + petition. */
export function buildCaseFillValues(bundle: CaseBundle) {
  const c = (bundle.sections.party_client ?? {}) as Record<string, unknown>;
  const sp = (bundle.sections.party_spouse ?? {}) as Record<string, unknown>;
  const m = (bundle.sections.marriage ?? {}) as Record<string, unknown>;
  const e = (bundle.sections.employment ?? {}) as Record<string, unknown>;
  const dv = (bundle.sections.domestic_violence ?? {}) as Record<string, unknown>;
  const tax = (bundle.sections.tax_information ?? {}) as Record<string, unknown>;
  const parenting = (bundle.sections.parenting ?? {}) as Record<string, unknown>;

  const clientName = join(c.first_name, c.middle_name, c.last_name);
  const spouseName = join(sp.first_name, sp.middle_name, sp.last_name);
  const clientPhone = s(c.cell_phone) || s(c.home_phone) || s(c.phone);
  const clientAddress = join(c.address_line1, c.address_line2);
  const clientCsz = cityStateZip(c.city, c.state, c.zip);
  const spouseAddress = sp.address_unknown
    ? ""
    : join(sp.address_line1, sp.address_line2);
  const spouseCsz = sp.address_unknown ? "" : cityStateZip(sp.city, sp.state, sp.zip);

  const marriageDate = s(m.marriage_date);
  const marriagePlace = join(m.marriage_city, m.marriage_state) || s(m.marriage_location);

  const rawChildren = (bundle.records.children ?? []) as Array<Record<string, unknown>>;
  const children = rawChildren.map((ch) => {
    const fullName = join(ch.first_name, ch.middle_name, ch.last_name);
    const dob = s(ch.date_of_birth);
    const res = childPrimaryResidence(ch);
    return {
      fullName,
      first: s(ch.first_name),
      middle: s(ch.middle_name),
      last: s(ch.last_name),
      dob,
      age: ageFromDob(dob),
      ssnLast4: s(ch.ssn_last4),
      gender: normalizeGender(ch.gender ?? ch.sex),
      primaryAddress: res.address,
      primaryCsz: res.csz,
      lengthAtAddress: res.length,
      livedWith: res.livedWith,
      livedFrom: res.livedFrom,
      livedTo: res.livedTo,
      bornPriorToMarriage: bornBefore(dob, marriageDate),
    };
  });

  const decisionMaking = s(parenting.decision_making).toLowerCase();
  const isJointDecision =
    decisionMaking.includes("joint") || s(parenting.custody_arrangement).toLowerCase().includes("joint");
  const isSoleDecision =
    decisionMaking.includes("sole") || s(parenting.custody_arrangement).toLowerCase().includes("sole");
  const jointByAgreement =
    parenting.joint_by_agreement === true
      ? true
      : parenting.joint_by_agreement === false
        ? false
        : null;

  const service = (bundle.service ?? {}) as Record<string, unknown>;

  return {
    clientName,
    spouseName,
    courtCaseNumber: s(service.court_case_number),
    petitionFiledOn: s(service.petition_filed_on),
    serviceCompletedOn: s(service.service_completed_on),
    serviceAddress: s(service.service_address),
    clientFirst: s(c.first_name),
    clientMiddle: s(c.middle_name),
    clientLast: s(c.last_name),
    spouseFirst: s(sp.first_name),
    spouseMiddle: s(sp.middle_name),
    spouseLast: s(sp.last_name),
    clientDob: s(c.date_of_birth),
    spouseDob: s(sp.date_of_birth),
    clientAddress,
    clientCsz,
    clientPhone,
    clientEmail: s(c.email),
    clientHeight: s(c.height),
    clientWeight: c.weight_lbs != null ? String(c.weight_lbs) : "",
    clientGender: normalizeGender(c.gender ?? c.sex),
    clientSsnLast4: c.ssn_unknown ? "" : s(c.ssn_last4),
    clientDriverLicenseLast4: c.driver_license_unknown
      ? ""
      : last4(c.driver_license_last4 ?? c.dl_last4 ?? c.drivers_license_last4),
    clientAzYears: c.az_years != null ? String(c.az_years) : "",
    clientAzMonths: c.az_months != null ? String(c.az_months) : "",
    clientAzResidency: azResidency(c.az_years, c.az_months),
    spouseAddress,
    spouseCsz,
    spousePhone: sp.phone_unknown ? "" : s(sp.cell_phone) || s(sp.home_phone) || s(sp.phone),
    spouseEmail: s(sp.email),
    spouseHeight: s(sp.height),
    spouseWeight: sp.weight_lbs != null ? String(sp.weight_lbs) : "",
    spouseGender: normalizeGender(sp.gender ?? sp.sex),
    spouseSsnLast4: sp.ssn_unknown ? "" : s(sp.ssn_last4),
    spouseDriverLicenseLast4: sp.driver_license_unknown
      ? ""
      : last4(sp.driver_license_last4 ?? sp.dl_last4 ?? sp.drivers_license_last4),
    spouseAzYears: sp.az_years != null ? String(sp.az_years) : "",
    spouseAzMonths: sp.az_months != null ? String(sp.az_months) : "",
    spouseAzResidency: azResidency(sp.az_years, sp.az_months),
    clientCourtTextsOptIn:
      c.court_texts_opt_in === true ? true : c.court_texts_opt_in === false ? false : null,
    spouseCourtTextsOptIn:
      sp.court_texts_opt_in === true ? true : sp.court_texts_opt_in === false ? false : null,
    interpreterNeeded: c.interpreter_needed === true,
    interpreterAnswered: typeof c.interpreter_needed === "boolean",
    interpreterLanguage: s(c.interpreter_language),
    parentInfoCompleted:
      parenting.parent_info_completed === true
        ? true
        : parenting.parent_info_completed === false
          ? false
          : null,
    marriageDate,
    separationDate: s(m.separation_date),
    marriagePlace,
    restoreName: Boolean(m.restore_former_name),
    restoredFirst: s(m.restored_first_name),
    restoredMiddle: s(m.restored_middle_name),
    restoredLast: s(m.restored_last_name),
    pregnant: bundle.gates.isSpousePregnant === true,
    pregnancyAnswered: typeof bundle.gates.isSpousePregnant === "boolean",
    dueDate: s(m.due_date),
    spouseIsFather: m.spouse_is_father === true,
    hasWrittenAgreement:
      m.has_written_agreement === true
        ? true
        : m.has_written_agreement === false
          ? false
          : null,
    clientEmployed: e.client_status === "employed",
    clientJobTitle: s(e.client_position),
    clientEmployer: s(e.client_employer_name),
    clientEmployerStreet: s(e.client_employer_address),
    clientEmployerCsz: cityStateZip(
      e.client_employer_city,
      e.client_employer_state,
      e.client_employer_zip
    ),
    clientEmployerAddress: join(
      e.client_employer_address,
      cityStateZip(e.client_employer_city, e.client_employer_state, e.client_employer_zip)
    ),
    clientEmployerPhone: s(e.client_employer_phone),
    clientIncome: money(e.client_monthly_income),
    clientIncomeNum: moneyNumber(e.client_monthly_income),
    spouseEmployed: e.spouse_status === "employed",
    spouseJobTitle: s(e.spouse_position),
    spouseEmployer: s(e.spouse_employer_name),
    spouseEmployerStreet: s(e.spouse_employer_address),
    spouseEmployerCsz: cityStateZip(
      e.spouse_employer_city,
      e.spouse_employer_state,
      e.spouse_employer_zip
    ),
    spouseEmployerAddress: join(
      e.spouse_employer_address,
      cityStateZip(e.spouse_employer_city, e.spouse_employer_state, e.spouse_employer_zip)
    ),
    spouseEmployerPhone: s(e.spouse_employer_phone),
    spouseIncome: money(e.spouse_monthly_income),
    spouseIncomeNum: moneyNumber(e.spouse_monthly_income),
    hasDv: dv.has_domestic_violence === true,
    dvAnswered: typeof dv.has_domestic_violence === "boolean",
    isCovenantMarriage:
      m.is_covenant_marriage === true
        ? true
        : m.is_covenant_marriage === false
          ? false
          : null,
    conciliationAttempted:
      m.conciliation_attempted === true
        ? true
        : m.conciliation_attempted === false
          ? false
          : null,
    spousalMaintenanceRequested:
      m.spousal_maintenance_requested === true
        ? true
        : m.spousal_maintenance_requested === false
          ? false
          : null,
    spousalMaintenanceFor: s(m.spousal_maintenance_for),
    hasCommunityProperty: bundle.gates.hasCommunityProperty === true,
    hasRealEstate: bundle.gates.hasRealEstate === true,
    hasVehicles: bundle.gates.hasVehicles === true,
    hasRetirement: bundle.gates.hasRetirementAccounts === true,
    hasHousehold: bundle.gates.hasHouseholdProperty === true,
    hasCommunityDebts: bundle.gates.hasCommunityDebts === true,
    hasSeparateProperty: bundle.gates.hasSeparateProperty === true,
    hasSeparateDebts: bundle.gates.hasSeparateDebts === true,
    taxClaimedBy: s(tax.dependents_claimed_by),
    taxFrequency: s(tax.claim_frequency),
    taxEvenYearClaimant: s(tax.even_year_claimant),
    taxGoingForwardFiling:
      tax.going_forward_filing === "separate" || tax.going_forward_filing === "joint"
        ? tax.going_forward_filing
        : tax.filing_status === "separate" || tax.filing_status === "joint"
          ? tax.filing_status
          : null,
    taxPreviousYearsFiling:
      tax.previous_years_filing === "separate" ||
      tax.previous_years_filing === "joint" ||
      tax.previous_years_filing === "not_applicable"
        ? tax.previous_years_filing
        : null,
    taxNotes: s(tax.notes),
    children,
    hasCommonChildren: bundle.gates.hasCommonChildren === true,
    childSupportPayer:
      parenting.child_support_payer === "client" || parenting.child_support_payer === "spouse"
        ? parenting.child_support_payer
        : null,
    hasExistingChildSupportOrder:
      parenting.has_existing_child_support_order === true
        ? true
        : parenting.has_existing_child_support_order === false
          ? false
          : null,
    hasDuiOrDrugConviction:
      parenting.has_dui_or_drug_conviction === true
        ? true
        : parenting.has_dui_or_drug_conviction === false
          ? false
          : null,
    parenting: {
      custodyArrangement: s(parenting.custody_arrangement),
      decisionMaking: s(parenting.decision_making),
      parentingTimeSchedule: s(parenting.parenting_time_schedule),
      notes: s(parenting.notes),
      visitationWanted:
        parenting.visitation_wanted === true
          ? true
          : parenting.visitation_wanted === false
            ? false
            : null,
      visitationDeniedReason: s(parenting.visitation_denied_reason),
      isJointDecision,
      isSoleDecision,
      /** true = both parents agree; false = requested by one; null = unknown */
      jointByAgreement,
      schedulePartyA: "",
      schedulePartyB: "",
      scheduleExchangeNotes: "",
      scheduleSource: "empty" as "ai" | "heuristic" | "empty",
      exchangeLocation: "",
      pickupTime: "",
      dropoffTime: "",
      transportationProvider:
        parenting.transportation_provider === "client" ||
        parenting.transportation_provider === "spouse" ||
        parenting.transportation_provider === "shared"
          ? parenting.transportation_provider
          : null,
      advanceNoticeDays:
        parenting.advance_notice_days != null ? String(parenting.advance_notice_days) : "",
      vacationWeeks: parenting.vacation_weeks != null ? String(parenting.vacation_weeks) : "",
      vacationNoticeDays:
        parenting.vacation_notice_days != null ? String(parenting.vacation_notice_days) : "",
      summerScheduleSame:
        parenting.summer_schedule_same === true
          ? true
          : parenting.summer_schedule_same === false
            ? false
            : null,
      summerScheduleNotes: s(parenting.summer_schedule_notes),
      addressChangeNoticeDays: "",
      jointReviewMonths: "",
      communicationMethod: "",
      communicationFrequency: "",
    },
    realEstate: bundle.records.real_estate as Array<Record<string, unknown>>,
    vehicles: bundle.records.vehicles as Array<Record<string, unknown>>,
    retirement: bundle.records.retirement_accounts as Array<Record<string, unknown>>,
    household: bundle.records.personal_property as Array<Record<string, unknown>>,
    communityDebts: bundle.records.community_debts as Array<Record<string, unknown>>,
    separateProperty: bundle.records.separate_property as Array<Record<string, unknown>>,
    separateDebts: bundle.records.separate_debts as Array<Record<string, unknown>>,
  };
}

export type CaseFillValues = ReturnType<typeof buildCaseFillValues>;

/** Shared caption block present on most AZ family-court forms. */
export function commonCaptionFields(v: CaseFillValues): Record<string, string | boolean> {
  return {
    "Person Filing": v.clientName,
    "Address if not protected": v.clientAddress,
    "City State Zip Code": v.clientCsz,
    Telephone: v.clientPhone,
    "Email Address": v.clientEmail,
    Email: v.clientEmail,
    "Case Number": v.courtCaseNumber,
    "Case No": v.courtCaseNumber,
    Case: v.courtCaseNumber,
    // Self-represented petitioner. Cover every Maricopa field-name variant, and
    // explicitly clear Attorney/Respondent — some templates ship those pre-checked.
    "Self without a Lawyer": true,
    "Self without a Lawyer OR": true,
    "Self without a Lawyer  OR": true,
    "Self without a Lawyer or": true,
    "Self without a Lawyer OR_2": true,
    "Self without a Lawyer  OR_2": true,
    "Self without a Laywer": true, // typo on some official templates
    Representing: true,
    Petitioner: true,
    "Petitioner OR": true,
    "Petitioner or": true,
    "Petitioner OR_2": true,
    "Attorney for": false,
    "Attorney for_2": false,
    Respondent: false,
    Respondent_2: false,
    "Name of PetitionerParty A": v.clientName,
    "Nameof Petitioner  Party A": v.clientName,
    "Name of Petitioner  Party A": v.clientName,
    "Name of Petitioner": v.clientName,
    "Petitioner  Party A": v.clientName,
    "PetitionerParty A": v.clientName,
    "Name of RespondentParty B": v.spouseName,
    "Name of Respondent  Party B": v.spouseName,
    "Name of Respondent": v.spouseName,
    "Respondent  Party B": v.spouseName,
    "RespondentParty B": v.spouseName,
    "Name of opposing party DR11f": v.spouseName,
  };
}

/**
 * DR22 Acceptance of Service — signed by the respondent (Party B), not the petitioner.
 * Pre-fill case caption and Party B contact; leave “Self/Attorney” for the signer.
 */
export function acceptanceCaptionFields(v: CaseFillValues): Record<string, string | boolean> {
  return {
    "Person Filing": v.spouseName,
    "Address if not protected": v.spouseAddress,
    "City State Zip Code": v.spouseCsz,
    Telephone: v.spousePhone,
    "Email Address": v.spouseEmail,
    "Case Number": v.courtCaseNumber,
    "Attorney for": false,
    "Petitioner OR": false,
    Respondent: true,
    "Name of Petitioner Party A": v.clientName,
    "Name of Respondent Party B": v.spouseName,
  };
}

