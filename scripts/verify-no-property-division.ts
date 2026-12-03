/**
 * Regenerate WOC petition for a no-property / no-debt case and assert
 * Requests §D "Make fair division" is unchecked.
 *
 *   npx tsx scripts/verify-no-property-division.ts
 */
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument } from "pdf-lib";
import { selectDocumentPack } from "../lib/documents/catalog";
import { buildCaseFillValues, type CaseBundle } from "../lib/documents/case-values";
import { enrichCaseFillValues } from "../lib/documents/enrich";
import { fieldsForTemplate } from "../lib/documents/fill-maps";
import { fillAcroFormPdf, mergePdfs } from "../lib/documents/fill-acroform";
import { templateRootForTrack } from "../lib/documents/paths";
import { assertPacketReady } from "../lib/documents/validate-packet";
import { buildTestCaseBundle } from "../lib/documents/test-fixture";

function check(form: ReturnType<PDFDocument["getForm"]>, name: string) {
  try {
    return form.getCheckBox(name).isChecked();
  } catch {
    return null;
  }
}

function cloneBundle(b: CaseBundle): CaseBundle {
  return JSON.parse(JSON.stringify(b)) as CaseBundle;
}

async function main() {
  const bundle = cloneBundle(buildTestCaseBundle());

  // Mirror client "no property / no debt" answers.
  Object.assign(bundle.kase, {
    has_community_property: false,
    has_real_estate: false,
    has_vehicles: false,
    has_retirement_accounts: false,
    has_community_debts: false,
    has_household_property: false,
    has_separate_property: false,
    has_separate_debts: false,
  });
  Object.assign(bundle.gates, {
    hasCommunityProperty: false,
    hasRealEstate: false,
    hasVehicles: false,
    hasRetirementAccounts: false,
    hasCommunityDebts: false,
    hasHouseholdProperty: false,
    hasSeparateProperty: false,
    hasSeparateDebts: false,
  });
  bundle.records = {
    ...bundle.records,
    children: [],
    real_estate: [],
    vehicles: [],
    personal_property: [],
    retirement_accounts: [],
    community_debts: [],
    separate_property: [],
    separate_debts: [],
  };

  const pack = selectDocumentPack({
    hasCommonChildren: false,
    decreePath: "default_decree",
    steps: ["filing"],
  });
  let values = buildCaseFillValues(bundle);
  assertPacketReady(values);
  values = await enrichCaseFillValues(values);

  const root = templateRootForTrack(pack.track);
  const parts: Uint8Array[] = [];
  let petitionForm: ReturnType<PDFDocument["getForm"]> | null = null;

  for (const tpl of pack.templates) {
    const abs = path.join(root, ...tpl.relativePath.split("/"));
    const map = fieldsForTemplate(tpl.id, values);
    const result = await fillAcroFormPdf(new Uint8Array(await fs.readFile(abs)), map);
    parts.push(result.bytes);
    if (tpl.id === "woc-filing-petition") {
      const pdf = await PDFDocument.load(result.bytes, { ignoreEncryption: true });
      petitionForm = pdf.getForm();
      console.log(`petition filled=${result.filled} skipped=${result.skipped}`);
    }
  }

  if (!petitionForm) throw new Error("Petition form missing from pack");

  const noCommunity = check(petitionForm, "No community property DRDA10f");
  const didAcquire = check(petitionForm, "Did acquire community property DRDA10f");
  const fairDivision = check(petitionForm, "Make fair division DRDA10f");
  const noDebts = check(petitionForm, "No community debts DRDA10f");
  const orderDebts = check(petitionForm, "Order each party to pay community debts DRDA10f");

  console.log(
    JSON.stringify({ noCommunity, didAcquire, fairDivision, noDebts, orderDebts }, null, 2)
  );

  const fails: string[] = [];
  if (noCommunity !== true) fails.push(`No community property should be checked (got ${noCommunity})`);
  if (didAcquire === true) fails.push(`Did acquire should be unchecked (got ${didAcquire})`);
  if (fairDivision === true) fails.push(`Make fair division should be unchecked (got ${fairDivision})`);
  if (noDebts !== true) fails.push(`No community debts should be checked (got ${noDebts})`);
  if (orderDebts === true) fails.push(`Order debts should be unchecked (got ${orderDebts})`);

  const outDir = path.join(process.cwd(), "tmp", "test-generated");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "divorce-docs-Martinez-WOC-no-property-verify.pdf");
  await fs.writeFile(outPath, await mergePdfs(parts));
  console.log(`Wrote: ${outPath}`);

  if (fails.length) {
    console.error("FAIL:\n" + fails.map((f) => `  - ${f}`).join("\n"));
    process.exit(1);
  }
  console.log("PASS: no-property / no-debt regenerate — fair division and debt order unchecked.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
