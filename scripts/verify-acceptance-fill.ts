import fs from "fs";
import path from "path";
import { PDFDocument } from "pdf-lib";
import { buildTestCaseBundle, buildTestCaseBundleWithChildren } from "../lib/documents/test-fixture";
import { buildCaseFillValues } from "../lib/documents/case-values";
import { acceptanceOfServiceFields } from "../lib/documents/fill-maps";
import { fillAcroFormPdf } from "../lib/documents/fill-acroform";

async function run(track: "woc" | "wc") {
  const bundle = track === "wc" ? buildTestCaseBundleWithChildren() : buildTestCaseBundle();
  (bundle as { service: Record<string, string> }).service = { court_case_number: "FC2026-1234" };
  const v = buildCaseFillValues(bundle);
  const fields = acceptanceOfServiceFields(v, track === "wc" ? "with_children" : "without_children");
  const rel = "2 Serving The Spouse Step 2/Acceptance of service  dr22fz.pdf";
  const abs = path.join(track === "wc" ? "Divorce WC" : "Divorce WOC", rel);
  const result = await fillAcroFormPdf(new Uint8Array(fs.readFileSync(abs)), fields);
  const pdf = await PDFDocument.load(result.bytes);
  const form = pdf.getForm();
  const pdfNames = new Set(form.getFields().map((f) => f.getName()));
  const missing = Object.keys(fields).filter((k) => !pdfNames.has(k));

  const chk = (n: string) => {
    try {
      return form.getCheckBox(n).isChecked();
    } catch {
      return null;
    }
  };
  const txt = (n: string) => {
    try {
      return form.getTextField(n).getText();
    } catch {
      return null;
    }
  };

  console.log(
    JSON.stringify(
      {
        track,
        filled: result.filled,
        skipped: result.skipped,
        missingCount: missing.length,
        missing,
        caseNum: txt("Case Number"),
        checks: {
          respondent: chk("Respondent"),
          petitionerOr: chk("Petitioner OR"),
          petition: chk("Petition DR22f"),
          summons: chk("Summons DR22f"),
          injunction: chk("Preliminary Injunction DR22f"),
          creditors: chk("Notice Regarding Creditors DR22f"),
          health: chk("Notice of your Rights about DR22f"),
          parenting: chk("Parenting Plan DR22f"),
          affidavit: chk("Affidavit Regarding Minor DR22f"),
          parentProgram: chk("Order and Notice to Attend DR22f"),
        },
      },
      null,
      2
    )
  );
}

async function main() {
  await run("woc");
  await run("wc");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});