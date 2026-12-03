import { promises as fs } from "fs";
import path from "path";
import {
  selectDocumentPack,
  selectServiceStepPack,
  type DecreePath,
  type PackStep,
} from "./catalog";
import { buildCaseFillValues } from "./case-values";
import { enrichCaseFillValues } from "./enrich";
import { fieldsForTemplate } from "./fill-maps";
import { fillAcroFormPdf, mergePdfs } from "./fill-acroform";
import { templateRootForTrack } from "./paths";
import { assertPacketReady, validatePacket, type PacketIssue } from "./validate-packet";
import type { loadCaseBundle } from "@/lib/questionnaire/data";

export type ServicePackMode = "acceptance" | "papers_to_serve" | "affidavit" | "alt_service";

export type GenerateOptions = {
  decreePath?: DecreePath;
  /** Default: filing packet only. Use full court pipeline when needed. */
  steps?: PackStep[];
  includeOptional?: boolean;
  onlyTemplateIds?: string[];
  /** Step 2 convenience packs (overrides steps when set). */
  servicePack?: ServicePackMode;
};

export type GenerateResult = {
  track: "with_children" | "without_children";
  decreePath: DecreePath;
  fileName: string;
  pdfBytes: Uint8Array;
  forms: { id: string; title: string; formCode: string | null; filled: number; skipped: number }[];
  warnings: PacketIssue[];
};

export async function generateCaseDocuments(
  bundle: Awaited<ReturnType<typeof loadCaseBundle>>,
  options: GenerateOptions = {}
): Promise<GenerateResult> {
  const pack = options.servicePack
    ? selectServiceStepPack({
        hasCommonChildren: bundle.gates.hasCommonChildren,
        mode: options.servicePack,
      })
    : selectDocumentPack({
        hasCommonChildren: bundle.gates.hasCommonChildren,
        decreePath: options.decreePath ?? "default_decree",
        steps: options.steps ?? ["filing"],
        includeOptional: options.includeOptional ?? false,
        onlyTemplateIds: options.onlyTemplateIds,
      });

  if (pack.templates.length === 0) {
    throw new Error("No templates selected for this case.");
  }

  const root = templateRootForTrack(pack.track);
  let values = buildCaseFillValues(bundle);

  // 1) Deterministic validation (block incomplete / contradictory packets)
  const warnings = validatePacket(values).filter((i) => i.severity === "warning");
  assertPacketReady(values);

  // 2) Optional AI/heuristic enrichment (schedule split, etc.)
  values = await enrichCaseFillValues(values);

  const filledParts: Uint8Array[] = [];
  const forms: GenerateResult["forms"] = [];

  // 3) Deterministic field maps → AcroForm fill
  for (const tpl of pack.templates) {
    const abs = path.join(root, ...tpl.relativePath.split("/"));
    const raw = await fs.readFile(abs);
    const map = fieldsForTemplate(tpl.id, values);
    const result = await fillAcroFormPdf(new Uint8Array(raw), map);
    filledParts.push(result.bytes);
    forms.push({
      id: tpl.id,
      title: tpl.title,
      formCode: tpl.formCode,
      filled: result.filled,
      skipped: result.skipped,
    });
  }

  const pdfBytes = await mergePdfs(filledParts);
  const party = bundle.sections.party_client as { last_name?: string | null } | null;
  const last = (party?.last_name || "case").replace(/[^a-zA-Z0-9_-]+/g, "_");
  const stamp = new Date().toISOString().slice(0, 10);
  const trackTag = pack.track === "with_children" ? "WC" : "WOC";
  const packTag =
    options.servicePack === "acceptance"
      ? "acceptance"
      : options.servicePack === "papers_to_serve"
        ? "serve-papers"
        : options.servicePack === "affidavit"
          ? "affidavit"
          : options.servicePack === "alt_service"
            ? "alt-service"
            : trackTag;
  const fileName = `divorce-docs-${last}-${packTag}-${stamp}.pdf`;

  return {
    track: pack.track,
    decreePath: pack.decreePath,
    fileName,
    pdfBytes,
    forms,
    warnings,
  };
}
