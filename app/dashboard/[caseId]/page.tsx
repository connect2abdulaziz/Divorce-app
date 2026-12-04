import Link from "next/link";
import { continueCase } from "@/app/dashboard/actions";
import { CaseSummary } from "@/components/questionnaire/CaseSummary";
import { FormPanel } from "@/components/questionnaire/FormPanel";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { caseDisplayName, getOwnedCase, listClientCases } from "@/lib/cases";
import { getCurrentUser } from "@/lib/questionnaire/current-case";
import { loadCaseBundle } from "@/lib/questionnaire/data";
import { percentComplete } from "@/lib/questionnaire/steps";
import { notFound } from "next/navigation";
import { GenerateDocumentsButton } from "@/components/documents/GenerateDocumentsButton";
import { ServiceStepPanel } from "@/components/service/ServiceStepPanel";
import { createSignedProofUrl, loadCaseService } from "@/lib/service/data";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatSavedAt(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusBadgeClass(status: string) {
  if (status === "submitted") {
    return "ldd-dashboard-row__badge ldd-dashboard-row__badge--submitted";
  }
  if (status === "completed") {
    return "ldd-dashboard-row__badge ldd-dashboard-row__badge--submitted";
  }
  return "ldd-dashboard-row__badge ldd-dashboard-row__badge--progress";
}

function statusLabel(status: string) {
  if (status === "submitted") return "Submitted";
  if (status === "completed") return "Completed";
  return "In progress";
}

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ caseId: string }> | { caseId: string };
}) {
  const { caseId } = await Promise.resolve(params);
  const user = await getCurrentUser();
  const owned = await getOwnedCase(user.id, caseId);
  if (!owned) notFound();

  const { kase, gates } = await loadCaseBundle(owned.id);
  const cases = await listClientCases(user.id);
  const listItem = cases.find((c) => c.id === owned.id);
  const title = listItem ? caseDisplayName(listItem) : "Arizona divorce questionnaire";
  const inProgress = kase.questionnaire_status === "in_progress";
  const percent = percentComplete(gates, kase.last_completed_section);
  const service = !inProgress ? await loadCaseService(owned.id) : null;
  let proofUrl: string | null = null;
  if (service?.proof_storage_path) {
    try {
      proofUrl = await createSignedProofUrl(service.proof_storage_path);
    } catch {
      proofUrl = null;
    }
  }

  return (
    <div className="ldd-dashboard-case ldd-questionnaire">
      <div className="ldd-dashboard-case__hero">
        <div className="min-w-0">
          <Link href="/dashboard" className="ldd-dashboard-case__back">
            ← All questionnaires
          </Link>
          <div className="ldd-dashboard-case__title-row mt-4">
            <h1 className="ldd-dashboard-case__title">{title}</h1>
            <span className={statusBadgeClass(kase.questionnaire_status)}>{statusLabel(kase.questionnaire_status)}</span>
          </div>
          <p className="ldd-dashboard-case__meta">
            {inProgress
              ? `${percent}% complete · Last saved ${formatSavedAt(kase.last_saved_at)}`
              : `Submitted ${formatDate(kase.submitted_at)}`}
          </p>
          {!inProgress ? (
            <p className="ldd-dashboard-case__notice mt-3">
              This questionnaire is locked after submission. Contact us if something needs to change.
              Download the Step 1 filing packet above, then complete Step 2 (serve the spouse) below.
            </p>
          ) : null}
        </div>

        <div className="ldd-dashboard-case__actions print:hidden">
          {inProgress ? (
            <form action={continueCase.bind(null, owned.id)}>
              <SubmitButton className="ldd-dashboard__btn ldd-dashboard__btn--primary" pendingLabel="Loading…">
                Continue questionnaire
              </SubmitButton>
            </form>
          ) : null}
          <GenerateDocumentsButton
            caseId={owned.id}
            className="ldd-dashboard__btn ldd-dashboard__btn--outline"
            label="Generate documents"
          />
        </div>
      </div>

      {!inProgress ? (
        <FormPanel>
          <div className="ldd-q-card-body ldd-q-card-body--step">
            <ServiceStepPanel caseId={owned.id} initial={service} proofUrl={proofUrl} />
          </div>
        </FormPanel>
      ) : null}

      <FormPanel>
        <div className="ldd-q-card-header">
          <div className="ldd-q-card-header__main">
            <h2 className="ldd-q-card-title">Answers</h2>
            <p className="ldd-q-card-subtitle">
              {inProgress
                ? "Edit from Review or by continuing the questionnaire."
                : "Read-only summary of what you submitted."}
            </p>
          </div>
        </div>
        <div className="ldd-q-card-body ldd-q-card-body--review">
          <CaseSummary
            caseId={owned.id}
            editHrefFor={inProgress ? (slug) => `/questionnaire/${slug}?from=review` : undefined}
          />
        </div>
      </FormPanel>
    </div>
  );
}