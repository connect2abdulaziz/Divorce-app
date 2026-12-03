"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GenerateDocumentsButton } from "@/components/documents/GenerateDocumentsButton";
import { Spinner } from "@/components/ui/SubmitButton";
import { saveCaseService, uploadServiceProof, verifyServiceProof } from "@/lib/service/actions";
import {
  serviceMethodLabel,
  serviceStatusLabel,
  type CaseServiceRow,
  type ServiceMethod,
} from "@/lib/service/types";

const METHODS: { value: ServiceMethod; title: string; help: string }[] = [
  {
    value: "acceptance",
    title: "Voluntary acceptance",
    help: "Spouse will sign Acceptance of Service instead of being personally served.",
  },
  {
    value: "process_server",
    title: "Process server / personal service",
    help: "Download papers for the server, then upload the signed proof of service.",
  },
  {
    value: "other",
    title: "Other method",
    help: "Alternative service or publication — staff will review the applicable forms.",
  },
];

function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
      {children}
    </label>
  );
}

function Help({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs leading-relaxed text-muted">{children}</p>;
}

export function ServiceStepPanel({
  caseId,
  initial,
  proofUrl,
  isStaff = false,
}: {
  caseId: string;
  initial: CaseServiceRow | null;
  proofUrl?: string | null;
  isStaff?: boolean;
}) {
  const router = useRouter();
  const [method, setMethod] = useState<ServiceMethod | "">(initial?.service_method ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const [uploadPending, startUpload] = useTransition();
  const [verifyPending, startVerify] = useTransition();

  const status = initial?.status ?? "not_started";
  const hasProof = Boolean(initial?.proof_storage_path);
  const activeMethod = (method || initial?.service_method || "") as ServiceMethod | "";

  useEffect(() => {
    setMethod(initial?.service_method ?? "");
  }, [initial?.service_method]);

  function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveCaseService(caseId, formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    startUpload(async () => {
      const result = await uploadServiceProof(caseId, formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      (event.target as HTMLFormElement).reset();
      router.refresh();
    });
  }

  function onVerify(verified: boolean) {
    setError(null);
    startVerify(async () => {
      const result = await verifyServiceProof(caseId, verified);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Step 2</p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-ink">Serve the other spouse</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            After the petition is filed, record how the spouse will be served, generate the matching
            forms, and upload proof when it is available.
          </p>
        </div>
        <span className="inline-flex rounded-full bg-navy/10 px-2.5 py-0.5 text-xs font-medium text-navy">
          {serviceStatusLabel(status)}
        </span>
      </div>

      <form onSubmit={onSave} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="court_case_number">Court case number</FieldLabel>
            <input
              id="court_case_number"
              name="court_case_number"
              defaultValue={initial?.court_case_number ?? ""}
              className="field-input"
              placeholder="e.g. FC2026-012345"
            />
            <Help>From the clerk after the petition is filed.</Help>
          </div>
          <div>
            <FieldLabel htmlFor="petition_filed_on">Petition filing date</FieldLabel>
            <input
              id="petition_filed_on"
              name="petition_filed_on"
              type="date"
              defaultValue={initial?.petition_filed_on ?? ""}
              className="field-input"
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Service method</legend>
          <div className="space-y-2">
            {METHODS.map((item) => (
              <label
                key={item.value}
                className={`flex cursor-pointer gap-3 rounded-xl border px-4 py-3 transition ${
                  method === item.value
                    ? "border-accent bg-accent-soft/40"
                    : "border-line/80 bg-white hover:border-line"
                }`}
              >
                <input
                  type="radio"
                  name="service_method"
                  value={item.value}
                  checked={method === item.value}
                  onChange={() => setMethod(item.value)}
                  className="mt-1"
                  required
                />
                <span>
                  <span className="block text-sm font-medium text-ink">{item.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{item.help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="service_address">Service address (if applicable)</FieldLabel>
            <input
              id="service_address"
              name="service_address"
              defaultValue={initial?.service_address ?? ""}
              className="field-input"
              placeholder="Address where papers were / will be served"
            />
          </div>
          <div>
            <FieldLabel htmlFor="service_completed_on">Date service completed</FieldLabel>
            <input
              id="service_completed_on"
              name="service_completed_on"
              type="date"
              defaultValue={initial?.service_completed_on ?? ""}
              className="field-input"
            />
          </div>
          <div>
            <FieldLabel htmlFor="proof_filed">Proof of service filed with the court?</FieldLabel>
            <select
              id="proof_filed"
              name="proof_filed"
              defaultValue={
                initial?.proof_filed === true ? "true" : initial?.proof_filed === false ? "false" : ""
              }
              className="field-select"
            >
              <option value="">Not sure yet</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </div>
        </div>

        {isStaff ? (
          <div>
            <FieldLabel htmlFor="staff_notes">Staff notes</FieldLabel>
            <textarea
              id="staff_notes"
              name="staff_notes"
              rows={3}
              defaultValue={initial?.staff_notes ?? ""}
              className="field-input"
              placeholder="Internal notes for alternate service, server name, etc."
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? (
              <span className="inline-flex items-center gap-2">
                <Spinner />
                Saving…
              </span>
            ) : (
              "Save service details"
            )}
          </button>
          {saved ? <p className="text-sm text-accent-dark">Saved.</p> : null}
          {initial?.service_method ? (
            <p className="text-sm text-muted">{serviceMethodLabel(initial.service_method)}</p>
          ) : null}
        </div>
      </form>

      {activeMethod === "acceptance" ? (
        <div className="rounded-xl border border-line/80 bg-canvas/60 px-4 py-4">
          <h3 className="text-sm font-semibold text-ink">Acceptance of Service</h3>
          <p className="mt-1 text-sm text-muted">
            Generate the Acceptance of Service form for the spouse to sign. Include the court case
            number above before generating when you have it.
          </p>
          <div className="mt-3">
            <GenerateDocumentsButton
              caseId={caseId}
              className="btn-secondary"
              label="Generate Acceptance of Service"
              servicePack="acceptance"
            />
          </div>
        </div>
      ) : null}

      {activeMethod === "process_server" ? (
        <div className="space-y-4 rounded-xl border border-line/80 bg-canvas/60 px-4 py-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">Papers for the process server</h3>
            <p className="mt-1 text-sm text-muted">
              Download the filing packet to give the process server, then upload the signed proof
              when it is returned.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <GenerateDocumentsButton
                caseId={caseId}
                className="btn-secondary"
                label="Generate papers to serve"
                servicePack="papers_to_serve"
              />
              <GenerateDocumentsButton
                caseId={caseId}
                className="btn-secondary"
                label="Generate Affidavit of Service"
                servicePack="affidavit"
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              Save the service address and completion date above so they appear on DR24.
            </p>
          </div>

          <form onSubmit={onUpload} className="space-y-3 border-t border-line/70 pt-4">
            <FieldLabel htmlFor="proof_file">Upload signed proof of service</FieldLabel>
            <input
              id="proof_file"
              name="proof_file"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-medium file:text-white"
              required
            />
            <button type="submit" className="btn-secondary" disabled={uploadPending}>
              {uploadPending ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner />
                  Uploading…
                </span>
              ) : (
                "Upload proof"
              )}
            </button>
          </form>
        </div>
      ) : null}

      {activeMethod === "other" ? (
        <div className="rounded-xl border border-line/80 bg-canvas/60 px-4 py-4">
          <h3 className="text-sm font-semibold text-ink">Other / alternative service</h3>
          <p className="mt-1 text-sm text-muted">
            This path needs staff review. Staff can generate the alternate-service packet after
            confirming the correct method.
          </p>
          {isStaff ? (
            <div className="mt-3">
              <GenerateDocumentsButton
                caseId={caseId}
                className="btn-secondary"
                label="Generate alternate service forms"
                servicePack="alt_service"
                includeOptional
              />
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Your case is marked for staff review. We will follow up with the correct forms.
            </p>
          )}
        </div>
      ) : null}

      {hasProof ? (
        <div className="rounded-xl border border-line/80 px-4 py-4">
          <h3 className="text-sm font-semibold text-ink">Proof on file</h3>
          <p className="mt-1 text-sm text-muted">
            {initial?.proof_file_name || "Uploaded proof"}
            {initial?.proof_uploaded_at
              ? ` · ${new Date(initial.proof_uploaded_at).toLocaleString()}`
              : ""}
            {initial?.proof_verified ? " · Verified by staff" : " · Pending staff verification"}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {proofUrl ? (
              <a href={proofUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                View proof
              </a>
            ) : null}
            {isStaff ? (
              initial?.proof_verified ? (
                <button
                  type="button"
                  className="btn-text text-sm"
                  disabled={verifyPending}
                  onClick={() => onVerify(false)}
                >
                  Clear verification
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={verifyPending}
                  onClick={() => onVerify(true)}
                >
                  {verifyPending ? "Saving…" : "Mark proof verified"}
                </button>
              )
            ) : null}
          </div>
        </div>
      ) : null}

      {error ? <p className="text-sm text-error">{error}</p> : null}
    </section>
  );
}
