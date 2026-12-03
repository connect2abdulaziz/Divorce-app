"use server";

import { revalidatePath } from "next/cache";
import { isStaffRole, requireStaff } from "@/lib/admin/current-staff";
import { getOwnedCase } from "@/lib/cases";
import { createClient } from "@/lib/supabase/server";
import {
  SERVICE_METHODS,
  type CaseServiceRow,
  type ServiceMethod,
  type ServiceStatus,
} from "./types";

type ActionResult = { ok: true } | { ok: false; error: string };

function asTrimmed(value: FormDataEntryValue | null, max: number) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  return raw.slice(0, max);
}

function asBool(value: FormDataEntryValue | null): boolean | null {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "true" || raw === "yes" || raw === "1") return true;
  if (raw === "false" || raw === "no" || raw === "0") return false;
  return null;
}

function asDate(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return raw;
}

function asMethod(value: FormDataEntryValue | null): ServiceMethod | null {
  const raw = String(value ?? "").trim();
  return (SERVICE_METHODS as readonly string[]).includes(raw) ? (raw as ServiceMethod) : null;
}

function deriveStatus(input: {
  method: ServiceMethod | null;
  proofPath: string | null;
  proofVerified: boolean;
  previous?: ServiceStatus;
}): ServiceStatus {
  if (input.proofVerified) return "verified";
  if (input.method === "other") return "needs_review";
  if (input.method === "process_server") {
    return input.proofPath ? "needs_review" : "awaiting_proof";
  }
  if (input.method === "acceptance") return "in_progress";
  if (input.method) return "in_progress";
  return input.previous ?? "not_started";
}

async function assertCanEditCase(caseId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in required.", supabase, user: null };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  const role = (profile as { role?: string } | null)?.role;
  const staff = isStaffRole(role);

  if (!staff) {
    const owned = await getOwnedCase(user.id, caseId);
    if (!owned) return { ok: false as const, error: "Case not found.", supabase, user };
  }

  return { ok: true as const, supabase, user, staff };
}

export async function saveCaseService(caseId: string, formData: FormData): Promise<ActionResult> {
  const access = await assertCanEditCase(caseId);
  if (!access.ok) return { ok: false, error: access.error };

  const method = asMethod(formData.get("service_method"));
  const serviceAddress = asTrimmed(formData.get("service_address"), 500);
  const serviceCompletedOn = asDate(formData.get("service_completed_on"));
  const proofFiled = asBool(formData.get("proof_filed"));
  const courtCaseNumber = asTrimmed(formData.get("court_case_number"), 80);
  const petitionFiledOn = asDate(formData.get("petition_filed_on"));
  const staffNotes = access.staff ? asTrimmed(formData.get("staff_notes"), 4000) : undefined;

  if (!method) {
    return { ok: false, error: "Select how the spouse was (or will be) served." };
  }

  const { data: existing } = await access.supabase
    .from("case_service" as never)
    .select("proof_storage_path, proof_verified, status" as never)
    .eq("case_id" as never, caseId as never)
    .maybeSingle();

  const row = existing as Pick<CaseServiceRow, "proof_storage_path" | "proof_verified" | "status"> | null;
  const status = deriveStatus({
    method,
    proofPath: row?.proof_storage_path ?? null,
    proofVerified: row?.proof_verified === true,
    previous: row?.status,
  });

  const payload: Record<string, unknown> = {
    case_id: caseId,
    service_method: method,
    service_address: serviceAddress,
    service_completed_on: serviceCompletedOn,
    proof_filed: proofFiled,
    court_case_number: courtCaseNumber,
    petition_filed_on: petitionFiledOn,
    status,
    updated_at: new Date().toISOString(),
  };
  if (staffNotes !== undefined) payload.staff_notes = staffNotes;

  const { error } = await access.supabase.from("case_service" as never).upsert(payload as never, {
    onConflict: "case_id",
  } as never);

  if (error) {
    return {
      ok: false,
      error: error.message.includes("case_service")
        ? "Service step is not available yet. Apply migration 0021_case_service.sql."
        : error.message,
    };
  }

  revalidatePath(`/dashboard/${caseId}`);
  revalidatePath(`/admin/cases/${caseId}`);
  return { ok: true };
}

export async function uploadServiceProof(caseId: string, formData: FormData): Promise<ActionResult> {
  const access = await assertCanEditCase(caseId);
  if (!access.ok) return { ok: false, error: access.error };

  const file = formData.get("proof_file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a PDF or image file to upload." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "Proof file must be 10 MB or smaller." };
  }

  const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return { ok: false, error: "Upload a PDF, JPG, PNG, or WebP file." };
  }

  const ext =
    file.type === "application/pdf"
      ? "pdf"
      : file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";
  const safeName = `proof-${Date.now()}.${ext}`;
  const path = `${caseId}/${safeName}`;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await access.supabase.storage
    .from("case-service-proofs")
    .upload(path, bytes, { contentType: file.type, upsert: true });

  if (uploadError) {
    return {
      ok: false,
      error: uploadError.message.includes("Bucket")
        ? "Proof storage is not configured. Apply migration 0021_case_service.sql."
        : uploadError.message,
    };
  }

  const { data: existing } = await access.supabase
    .from("case_service" as never)
    .select("service_method, court_case_number, service_address, service_completed_on" as never)
    .eq("case_id" as never, caseId as never)
    .maybeSingle();
  const row = existing as {
    service_method?: ServiceMethod | null;
    court_case_number?: string | null;
    service_address?: string | null;
    service_completed_on?: string | null;
  } | null;
  const method = row?.service_method ?? null;
  if (method !== "process_server") {
    return { ok: false, error: "Save service details and choose process server before uploading proof." };
  }

  const status = deriveStatus({
    method,
    proofPath: path,
    proofVerified: false,
  });

  const { error } = await access.supabase.from("case_service" as never).upsert(
    {
      case_id: caseId,
      proof_storage_path: path,
      proof_file_name: file.name.slice(0, 200),
      proof_content_type: file.type,
      proof_uploaded_at: new Date().toISOString(),
      proof_uploaded_by: access.user!.id,
      proof_verified: false,
      proof_verified_at: null,
      proof_verified_by: null,
      status,
      service_method: method,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: "case_id" } as never
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath(`/dashboard/${caseId}`);
  revalidatePath(`/admin/cases/${caseId}`);
  return { ok: true };
}

export async function verifyServiceProof(caseId: string, verified: boolean): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in required." };

  const { data: existing, error: loadError } = await supabase
    .from("case_service" as never)
    .select("*" as never)
    .eq("case_id" as never, caseId as never)
    .maybeSingle();

  if (loadError) return { ok: false, error: loadError.message };
  const row = existing as CaseServiceRow | null;
  if (!row) return { ok: false, error: "Save service details before verifying proof." };
  if (verified && !row.proof_storage_path) {
    return { ok: false, error: "Upload proof of service before marking it verified." };
  }

  const method = row.service_method;
  const status = verified
    ? "verified"
    : deriveStatus({
        method,
        proofPath: row.proof_storage_path,
        proofVerified: false,
      });

  const { error } = await supabase
    .from("case_service" as never)
    .update({
      proof_verified: verified,
      proof_verified_at: verified ? new Date().toISOString() : null,
      proof_verified_by: verified ? user.id : null,
      status,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("case_id" as never, caseId as never);

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/dashboard/${caseId}`);
  revalidatePath(`/admin/cases/${caseId}`);
  return { ok: true };
}
