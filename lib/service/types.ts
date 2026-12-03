export const SERVICE_METHODS = ["acceptance", "process_server", "other"] as const;
export type ServiceMethod = (typeof SERVICE_METHODS)[number];

export const SERVICE_STATUSES = [
  "not_started",
  "in_progress",
  "awaiting_proof",
  "needs_review",
  "verified",
] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];

export type CaseServiceRow = {
  case_id: string;
  service_method: ServiceMethod | null;
  service_address: string | null;
  service_completed_on: string | null;
  proof_filed: boolean | null;
  court_case_number: string | null;
  petition_filed_on: string | null;
  proof_storage_path: string | null;
  proof_file_name: string | null;
  proof_content_type: string | null;
  proof_uploaded_at: string | null;
  proof_uploaded_by: string | null;
  proof_verified: boolean;
  proof_verified_at: string | null;
  proof_verified_by: string | null;
  staff_notes: string | null;
  status: ServiceStatus;
  created_at: string;
  updated_at: string;
};

export function serviceMethodLabel(method: ServiceMethod | null | undefined) {
  switch (method) {
    case "acceptance":
      return "Voluntary acceptance of service";
    case "process_server":
      return "Process server / personal service";
    case "other":
      return "Other method (staff review)";
    default:
      return "Not selected";
  }
}

export function serviceStatusLabel(status: ServiceStatus | null | undefined) {
  switch (status) {
    case "in_progress":
      return "In progress";
    case "awaiting_proof":
      return "Awaiting proof";
    case "needs_review":
      return "Needs staff review";
    case "verified":
      return "Verified";
    default:
      return "Not started";
  }
}
