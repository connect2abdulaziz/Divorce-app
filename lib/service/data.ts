import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { CaseServiceRow } from "./types";

export const loadCaseService = cache(async (caseId: string): Promise<CaseServiceRow | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("case_service" as never)
    .select("*")
    .eq("case_id" as never, caseId as never)
    .maybeSingle();

  if (error) {
    // Migration not applied yet — treat as empty rather than crashing the page.
    if (error.code === "42P01" || error.message.includes("case_service")) {
      return null;
    }
    throw error;
  }

  return (data as CaseServiceRow | null) ?? null;
});

export async function createSignedProofUrl(path: string, expiresIn = 3600) {
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("case-service-proofs")
    .createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}
