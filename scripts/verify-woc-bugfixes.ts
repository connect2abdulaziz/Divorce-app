/**
 * Generate WOC via the same path as the app, then assert the four PDF bugfixes
 * on each filled form before merge (merge drops AcroForm fields).
 *
 *   npx tsx scripts/verify-woc-bugfixes.ts
 */
import { promises as fs } from "fs";
import path from "path";
import { PDFDocument } from "pdf-lib";
import { selectDocumentPack } from "../lib/documents/catalog";
import { buildCaseFillValues } from "../lib/documents/case-values";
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

function text(form: ReturnType<PDFDocument["getForm"]>, name: string) {
  try {
    return form.getTextField(name).getText() ?? "";
  } catch {
    return null;
  }
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function main() {
  const bundle = buildTestCaseBundle();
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
  const byId: Record<string, ReturnType<PDFDocument["getForm"]>> = {};

  for (const tpl of pack.templates) {
    const abs = path.join(root, ...tpl.relativePath.split("/"));
    const map = fieldsForTemplate(tpl.id, values);
    const result = await fillAcroFormPdf(new Uint8Array(await fs.readFile(abs)), map);
    parts.push(result.bytes);
    const pdf = await PDFDocument.load(result.bytes, { ignoreEncryption: true });
    byId[tpl.id] = pdf.getForm();
    console.log(`filled ${tpl.id}: ${result.filled} fields`);
  }

  const petitionId = Object.keys(byId).find((id) => /petition/i.test(id));
  const coverId = Object.keys(byId).find((id) => /sensitive|cover/i.test(id));
  const creditorsId = Object.keys(byId).find((id) => /creditor/i.test(id));
  if (!petitionId || !coverId || !creditorsId) {
    throw new Error(`Missing forms. ids=${Object.keys(byId).join(", ")}`);
  }

  const petition = byId[petitionId];
  const cover = byId[coverId];
  const creditors = byId[creditorsId];

  const dob = text(petition, "Date of Birth DRDA10f");
  const marriage = text(petition, "INFORMATION ABOUT MY MARRIAGE DRDA10f");
  const coverDob = text(cover, "Date of Birth MonthDayYear 1 DRSDS10f_An");

  assert(/^\d{2}\/\d{2}\/\d{4}$/.test(String(dob)), `petition DOB US format (${dob})`);
  assert(/^\d{2}\/\d{2}\/\d{4}$/.test(String(marriage)), `marriage date US format (${marriage})`);
  assert(/^\d{2}\/\d{2}\/\d{4}$/.test(String(coverDob)), `cover DOB US format (${coverDob})`);

  assert(
    check(petition, "Self without a Lawyer") === true ||
      check(petition, "Self without a Lawyer OR") === true,
    "petition Self checked"
  );
  assert(check(petition, "Attorney for") === false, "petition Attorney cleared");
  assert(
    check(petition, "Petitioner") === true || check(petition, "Petitioner OR") === true,
    "petition Petitioner checked"
  );
  assert(check(petition, "Conciliation Services would not work DRDA10f") === true, "conciliation checked");
  assert(check(petition, "I have lived in AZ for 90 days DRDA10f") === true, "petitioner 90-day checked");
  assert(check(petition, "My spouse lived in AZ for 90 days DRDA10f") === false, "spouse 90-day cleared");

  assert(
    check(cover, "Self without a Lawyer") === true ||
      check(cover, "Self without a Lawyer OR") === true,
    "cover Self checked"
  );
  assert(check(cover, "Attorney for") === false, "cover Attorney cleared");
  assert(check(cover, "Respondent") === false, "cover Respondent cleared");
  assert(
    check(creditors, "Self without a Lawyer") === true ||
      check(creditors, "Self without a Lawyer OR") === true,
    "creditors Self checked"
  );
  assert(check(creditors, "Attorney for") === false, "creditors Attorney cleared");

  const merged = await mergePdfs(parts);
  const outDir = path.join(process.cwd(), "tmp", "test-generated");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "divorce-docs-Martinez-WOC-bugfix-verify.pdf");
  await fs.writeFile(outPath, merged);
  console.log(`\nWrote packet: ${outPath} (${merged.byteLength} bytes)`);
  console.log("All four bugfixes verified on full generate path.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
