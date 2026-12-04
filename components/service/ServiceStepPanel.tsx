"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GenerateDocumentsButton } from "@/components/documents/GenerateDocumentsButton";
import { Spinner } from "@/components/ui/SubmitButton";
import { saveCaseService, uploadServiceProof, verifyServiceProof } from "@/lib/service/actions";
import {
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
  const [proofFileName, setProofFileName] = useState("No file selected");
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
      setProofFileName("No file selected");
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
    <section className="ldd-q-section">
      <div className="ldd-q-step-head">
        <div className="min-w-0">
          <p className="ldd-q-step-head__eyebrow">Step 2</p>
          <h2 className="ldd-q-step-head__title">Serve the other spouse</h2>
          <p className="ldd-q-step-head__desc">
            After the petition is filed, record how the spouse will be served, generate the matching
            forms, and upload proof when it is available.
          </p>
        </div>
        <span className="ldd-q-status-badge">{serviceStatusLabel(status)}</span>
      </div>

      <div
        className={`ldd-q-service-step-layout${activeMethod ? " ldd-q-service-step-layout--with-panel" : ""}`}
      >
        <form onSubmit={onSave} className="ldd-q-service-step-form">
          <div className="ldd-q-service-step__court ldd-q-grid ldd-q-grid--2">
            <div className="ldd-q-field">
              <label htmlFor="court_case_number" className="ldd-q-label">
                Court case number
              </label>
              <input
                id="court_case_number"
                name="court_case_number"
                defaultValue={initial?.court_case_number ?? ""}
                className="ldd-q-input"
                placeholder="e.g. FC2026-012345"
              />
              <p className="ldd-q-hint">From the clerk after the petition is filed.</p>
            </div>
            <div className="ldd-q-field">
              <label htmlFor="petition_filed_on" className="ldd-q-label">
                Petition filing date
              </label>
              <input
                id="petition_filed_on"
                name="petition_filed_on"
                type="date"
                defaultValue={initial?.petition_filed_on ?? ""}
                className="ldd-q-input"
              />
            </div>
          </div>

          <hr className="ldd-q-service-step__rule" />

          <fieldset className="ldd-q-field ldd-q-service-step__methods">
            <legend className="ldd-q-label">Service method</legend>
            <div className="ldd-q-method-list ldd-q-method-list--triple">
              {METHODS.map((item) => (
                <label
                  key={item.value}
                  className={`ldd-q-method-option${method === item.value ? " is-selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="service_method"
                    value={item.value}
                    checked={method === item.value}
                    onChange={() => setMethod(item.value)}
                    className="ldd-q-method-option__input"
                    required
                  />
                  <span className="ldd-q-method-option__body">
                    <span className="ldd-q-method-option__title">{item.title}</span>
                    <span className="ldd-q-method-option__help">{item.help}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <hr className="ldd-q-service-step__rule" />

          <div className="ldd-q-service-workspace__details">
            <h3 className="ldd-q-service-step__subhead">Service details</h3>
            <div className="ldd-q-service-step__fields">
              <div className="ldd-q-field">
                <label htmlFor="service_address" className="ldd-q-label">
                  Service address (if applicable)
                </label>
                <input
                  id="service_address"
                  name="service_address"
                  defaultValue={initial?.service_address ?? ""}
                  className="ldd-q-input"
                  placeholder="Address where papers were / will be served"
                />
              </div>
              <div className="ldd-q-field">
                <label htmlFor="service_completed_on" className="ldd-q-label">
                  Date service completed
                </label>
                <input
                  id="service_completed_on"
                  name="service_completed_on"
                  type="date"
                  defaultValue={initial?.service_completed_on ?? ""}
                  className="ldd-q-input"
                />
              </div>
              <div className="ldd-q-field">
                <label htmlFor="proof_filed" className="ldd-q-label">
                  Proof of service filed with the court?
                </label>
                <select
                  id="proof_filed"
                  name="proof_filed"
                  defaultValue={
                    initial?.proof_filed === true
                      ? "true"
                      : initial?.proof_filed === false
                        ? "false"
                        : ""
                  }
                  className="ldd-q-select"
                >
                  <option value="">Not sure yet</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </div>
            </div>

            {isStaff ? (
              <div className="ldd-q-field">
                <label htmlFor="staff_notes" className="ldd-q-label">
                  Staff notes
                </label>
                <textarea
                  id="staff_notes"
                  name="staff_notes"
                  rows={3}
                  defaultValue={initial?.staff_notes ?? ""}
                  className="ldd-q-input ldd-q-textarea"
                  placeholder="Internal notes for alternate service, server name, etc."
                />
              </div>
            ) : null}

            <div className="ldd-q-form-actions">
              <button type="submit" className="ldd-q-btn ldd-q-btn--primary" disabled={pending}>
                {pending ? (
                  <span className="ldd-q-btn__pending">
                    <Spinner />
                    Saving…
                  </span>
                ) : (
                  "Save service details"
                )}
              </button>
              {saved ? <p className="ldd-q-form-actions__note">Saved.</p> : null}
            </div>
          </div>
        </form>

        {activeMethod ? (
          <aside className="ldd-q-service-workspace__aside" aria-live="polite">
            {activeMethod === "acceptance" ? (
              <div className="ldd-q-callout">
                <h3 className="ldd-q-callout__title">Acceptance of Service</h3>
                <p className="ldd-q-callout__text">
                  Generate the Acceptance of Service form for the spouse to sign. Include the court case
                  number above before generating when you have it.
                </p>
                <div className="ldd-q-callout__actions">
                  <GenerateDocumentsButton
                    caseId={caseId}
                    className="ldd-q-btn ldd-q-btn--secondary"
                    label="Generate Acceptance of Service"
                    servicePack="acceptance"
                  />
                </div>
              </div>
            ) : null}

            {activeMethod === "process_server" ? (
              <div className="ldd-q-callout">
                <h3 className="ldd-q-callout__title">Papers for the process server</h3>
                <p className="ldd-q-callout__text">
                  Download the filing packet to give the process server, then upload the signed proof when
                  it is returned.
                </p>
                <div className="ldd-q-callout__group">
                  <div className="ldd-q-callout__actions">
                    <GenerateDocumentsButton
                      caseId={caseId}
                      className="ldd-q-btn ldd-q-btn--secondary"
                      label="Generate papers to serve"
                      servicePack="papers_to_serve"
                    />
                    <GenerateDocumentsButton
                      caseId={caseId}
                      className="ldd-q-btn ldd-q-btn--secondary"
                      label="Generate Affidavit of Service"
                      servicePack="affidavit"
                    />
                  </div>
                  <p className="ldd-q-hint ldd-q-callout__hint">
                    Save the service address and completion date before generating so they appear on DR24.
                  </p>
                </div>

                <form onSubmit={onUpload} className="ldd-q-callout__divider">
                  <div className="ldd-q-field">
                    <span className="ldd-q-label" id="proof_file_label">
                      Upload signed proof of service
                    </span>
                    <label className="ldd-q-file-zone">
                      <input
                        id="proof_file"
                        name="proof_file"
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        className="ldd-q-file-zone__input"
                        required
                        aria-labelledby="proof_file_label"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          setProofFileName(file?.name ?? "No file selected");
                        }}
                      />
                      <span className="ldd-q-file-zone__inner">
                        <span className="ldd-q-file-zone__cta">Choose file</span>
                        <span className="ldd-q-file-zone__name">{proofFileName}</span>
                      </span>
                    </label>
                  </div>
                  <div className="ldd-q-form-actions">
                    <button type="submit" className="ldd-q-btn ldd-q-btn--primary" disabled={uploadPending}>
                      {uploadPending ? (
                        <span className="ldd-q-btn__pending">
                          <Spinner />
                          Uploading…
                        </span>
                      ) : (
                        "Upload proof"
                      )}
                    </button>
                  </div>
                </form>
              </div>
            ) : null}

            {activeMethod === "other" ? (
              <div className="ldd-q-callout">
                <h3 className="ldd-q-callout__title">Other / alternative service</h3>
                <p className="ldd-q-callout__text">
                  This path needs staff review. Staff can generate the alternate-service packet after
                  confirming the correct method.
                </p>
                {isStaff ? (
                  <div className="ldd-q-callout__actions">
                    <GenerateDocumentsButton
                      caseId={caseId}
                      className="ldd-q-btn ldd-q-btn--secondary"
                      label="Generate alternate service forms"
                      servicePack="alt_service"
                      includeOptional
                    />
                  </div>
                ) : (
                  <p className="ldd-q-callout__text">
                    Your case is marked for staff review. We will follow up with the correct forms.
                  </p>
                )}
              </div>
            ) : null}

            {hasProof ? (
              <div className="ldd-q-callout">
                <h3 className="ldd-q-callout__title">Proof on file</h3>
                <p className="ldd-q-callout__text">
                  {initial?.proof_file_name || "Uploaded proof"}
                  {initial?.proof_uploaded_at
                    ? ` · ${new Date(initial.proof_uploaded_at).toLocaleString()}`
                    : ""}
                  {initial?.proof_verified ? " · Verified by staff" : " · Pending staff verification"}
                </p>
                <div className="ldd-q-callout__actions">
                  {proofUrl ? (
                    <a
                      href={proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ldd-q-btn ldd-q-btn--secondary"
                    >
                      View proof
                    </a>
                  ) : null}
                  {isStaff ? (
                    initial?.proof_verified ? (
                      <button
                        type="button"
                        className="ldd-q-btn ldd-q-btn--text"
                        disabled={verifyPending}
                        onClick={() => onVerify(false)}
                      >
                        Clear verification
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ldd-q-btn ldd-q-btn--primary"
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
          </aside>
        ) : null}

        {error ? <p className="ldd-q-error ldd-q-service-step__error">{error}</p> : null}
      </div>
    </section>
  );
}