import type { ReactNode } from "react";
import { loadCaseBundle } from "@/lib/questionnaire/data";
import {
  EmptyNote,
  GridItem,
  InfoGrid,
  KVRow,
  PartyColumns,
  RecordBlock,
  RecordList,
  Section,
} from "@/components/questionnaire/case-summary/patterns";

function money(v: unknown) {
  return v == null ? "—" : `$${Number(v).toLocaleString()}`;
}

function dispositionLabel(assigned_to: string | null) {
  if (assigned_to === "sell") return "Sell & split 50/50";
  if (assigned_to === "client") return "I keep it";
  if (assigned_to === "spouse") return "Spouse keeps it";
  if (assigned_to === "joint") return "Keep jointly";
  return assigned_to;
}

export async function CaseSummary({
  caseId,
  editHrefFor,
}: {
  caseId: string;
  editHrefFor?: (slug: string) => string;
}) {
  const { sections, records, gates } = await loadCaseBundle(caseId);

  type Row = Record<string, unknown>;
  const c = (sections.party_client ?? {}) as Row;
  const s = (sections.party_spouse ?? {}) as Row;
  const m = (sections.marriage ?? {}) as Row;
  const e = (sections.employment ?? {}) as Row;
  const dv = (sections.domestic_violence ?? {}) as Row;
  const p = (sections.parenting ?? {}) as Row;
  const t = (sections.tax_information ?? {}) as Row;

  const edit = (slug: string) => editHrefFor?.(slug);

  const clientAddress = [c.address_line1, c.address_line2, c.city, c.state, c.zip]
    .filter(Boolean)
    .join(", ");
  const spouseAddress = s.address_unknown
    ? "Unknown"
    : [s.address_line1, s.address_line2, s.city, s.state, s.zip].filter(Boolean).join(", ") || null;

  return (
    <div className="ldd-q-answers-summary">
      <Section title="Your Information" editHref={edit("client-info")}>
        <PartyColumns
          left={
            <>
              <KVRow
                label="Name"
                value={[c.first_name, c.middle_name, c.last_name].filter(Boolean).join(" ") as string}
              />
              <KVRow label="Date of birth" value={c.date_of_birth as ReactNode} />
              <KVRow
                label="Gender"
                value={c.gender === "male" ? "Male" : c.gender === "female" ? "Female" : null}
              />
              <KVRow label="Height" value={c.height as ReactNode} />
              <KVRow label="Weight" value={c.weight_lbs != null ? `${c.weight_lbs} lbs` : null} />
              <KVRow
                label="Arizona residency"
                value={
                  c.az_years != null || c.az_months != null
                    ? `${c.az_years ?? 0} yr ${c.az_months ?? 0} mo`
                    : null
                }
              />
            </>
          }
          right={
            <>
              <KVRow label="Home phone" value={(c.home_phone as ReactNode) || "—"} />
              <KVRow label="Cell phone" value={c.cell_phone as ReactNode} />
              <KVRow label="Email" value={c.email as ReactNode} />
              <KVRow
                label="SSN (last 4)"
                value={c.ssn_unknown ? "Not provided" : c.ssn_last4 ? `•••-••-${c.ssn_last4}` : null}
              />
              <KVRow
                label="DL (last 4)"
                value={
                  c.driver_license_unknown
                    ? "Not provided"
                    : c.driver_license_last4
                      ? `••••${c.driver_license_last4}`
                      : null
                }
              />
            </>
          }
          address={{ label: "Address", value: clientAddress }}
        />
      </Section>

      <Section title="Spouse Information" editHref={edit("spouse-info")}>
        <PartyColumns
          left={
            <>
              <KVRow
                label="Name"
                value={[s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" ") as string}
              />
              <KVRow label="Date of birth" value={s.date_of_birth as ReactNode} />
              <KVRow
                label="Gender"
                value={s.gender === "male" ? "Male" : s.gender === "female" ? "Female" : null}
              />
              <KVRow label="Height" value={s.height as ReactNode} />
              <KVRow label="Weight" value={s.weight_lbs != null ? `${s.weight_lbs} lbs` : null} />
              <KVRow
                label="Arizona residency"
                value={
                  s.az_years != null || s.az_months != null
                    ? `${s.az_years ?? 0} yr ${s.az_months ?? 0} mo`
                    : null
                }
              />
            </>
          }
          right={
            <>
              <KVRow
                label="Home phone"
                value={s.phone_unknown ? "Unknown" : ((s.home_phone as ReactNode) || "—")}
              />
              <KVRow label="Cell phone" value={s.phone_unknown ? "Unknown" : (s.cell_phone as ReactNode)} />
              <KVRow label="Email" value={s.email as ReactNode} />
              <KVRow
                label="SSN (last 4)"
                value={s.ssn_unknown ? "Unknown" : s.ssn_last4 ? `•••-••-${s.ssn_last4}` : null}
              />
            </>
          }
          address={{ label: "Address", value: spouseAddress }}
        />
      </Section>

      <Section title="Marriage" editHref={edit("marriage")}>
        <InfoGrid>
          <GridItem label="Married" value={m.marriage_date as ReactNode} />
          <GridItem label="Separated" value={m.separation_date as ReactNode} />
          <GridItem
            label="Place"
            value={
              ([m.marriage_city, m.marriage_state].filter(Boolean).join(", ") ||
                (m.marriage_location as string)) as ReactNode
            }
          />
          <GridItem label="Grounds" value={m.grounds as ReactNode} />
          <GridItem
            label="Name restoration"
            value={
              m.restore_former_name
                ? ([m.restored_first_name, m.restored_middle_name, m.restored_last_name]
                    .filter(Boolean)
                    .join(" ") as string) || "Yes"
                : m.restore_former_name === false
                  ? "No"
                  : null
            }
          />
          {gates.isSpousePregnant ? (
            <>
              <GridItem label="Pregnant" value="Yes" />
              <GridItem
                label="Spouse is father"
                value={
                  m.spouse_is_father === true ? "Yes" : m.spouse_is_father === false ? "No" : null
                }
              />
              <GridItem label="Due date" value={m.due_date as ReactNode} />
            </>
          ) : null}
        </InfoGrid>
      </Section>

      <Section title="Employment" editHref={edit("employment")}>
        <InfoGrid>
          <GridItem
            label="You"
            value={
              e.client_status === "employed"
                ? ([e.client_employer_name, e.client_position].filter(Boolean).join(" · ") as string) ||
                  "Employed"
                : e.client_status === "not_employed"
                  ? "Not employed"
                  : (e.client_status as ReactNode)
            }
          />
          {e.client_status === "employed" ? (
            <>
              <GridItem label="Your monthly income" value={money(e.client_monthly_income)} />
              <GridItem label="Your employer phone" value={e.client_employer_phone as ReactNode} />
            </>
          ) : null}
          <GridItem
            label="Spouse"
            value={
              e.spouse_status === "employed"
                ? ([e.spouse_employer_name, e.spouse_position].filter(Boolean).join(" · ") as string) ||
                  "Employed"
                : e.spouse_status === "unknown"
                  ? "Unknown"
                  : e.spouse_status === "not_employed"
                    ? "Not employed"
                    : (e.spouse_status as ReactNode)
            }
          />
          {e.spouse_status === "employed" ? (
            <>
              <GridItem label="Spouse monthly income" value={money(e.spouse_monthly_income)} />
              <GridItem label="Spouse employer phone" value={e.spouse_employer_phone as ReactNode} />
            </>
          ) : null}
        </InfoGrid>
      </Section>

      <Section title="Domestic Violence" editHref={edit("domestic-violence")}>
        <InfoGrid>
          <GridItem
            label="History of DV"
            value={
              typeof dv.has_domestic_violence === "boolean"
                ? dv.has_domestic_violence
                  ? "Yes"
                  : "No"
                : "—"
            }
          />
          {dv.has_domestic_violence === true ? (
            <>
              <GridItem
                label="Order of protection"
                value={dv.order_of_protection_exists ? "Yes" : "No"}
              />
              {dv.order_of_protection_exists ? (
                <>
                  <GridItem
                    label="Filed by"
                    value={
                      dv.filed_by === "client"
                        ? "Me"
                        : dv.filed_by === "spouse"
                          ? "Spouse"
                          : (dv.filed_by as ReactNode)
                    }
                  />
                  <GridItem label="Against whom" value={dv.against_whom as ReactNode} />
                  <GridItem label="Date issued" value={dv.date_issued as ReactNode} />
                  <GridItem
                    label="City / state"
                    value={[dv.oop_city, dv.oop_state].filter(Boolean).join(", ") || null}
                  />
                </>
              ) : null}
            </>
          ) : null}
        </InfoGrid>
      </Section>

      <Section title="Children" editHref={edit("children")}>
        {!gates.hasCommonChildren ? <EmptyNote>No common children.</EmptyNote> : null}
        {gates.hasCommonChildren && records.children.length === 0 ? (
          <EmptyNote>No children listed.</EmptyNote>
        ) : null}
        {records.children.length > 0 ? (
          <RecordList>
            {records.children.map(
              (
                child: {
                  id: string;
                  first_name: string | null;
                  middle_name?: string | null;
                  last_name: string | null;
                  date_of_birth: string | null;
                  ssn_last4?: string | null;
                },
                index
              ) => (
                <RecordBlock
                  key={child.id}
                  title={`Child ${index + 1}`}
                >
                  <InfoGrid>
                    <GridItem
                      label="Name"
                      value={[child.first_name, child.middle_name, child.last_name]
                        .filter(Boolean)
                        .join(" ")}
                    />
                    <GridItem label="Date of birth" value={child.date_of_birth as ReactNode} />
                    <GridItem
                      label="SSN (last 4)"
                      value={child.ssn_last4 ? `•••-••-${child.ssn_last4}` : null}
                    />
                  </InfoGrid>
                </RecordBlock>
              )
            )}
          </RecordList>
        ) : null}
      </Section>

      {gates.hasCommonChildren && (
        <Section title="Custody / Parenting" editHref={edit("parenting")}>
          <InfoGrid>
            <GridItem
              label="Custody"
              value={
                p.custody_arrangement === "joint"
                  ? "Joint custody"
                  : p.custody_arrangement === "sole"
                    ? "Sole custody"
                    : (p.custody_arrangement as ReactNode)
              }
            />
            <GridItem
              label="Visitation"
              value={
                p.visitation_wanted === true ? "Yes" : p.visitation_wanted === false ? "No" : null
              }
            />
            {p.visitation_wanted === false ? (
              <GridItem label="Why no visitation" value={p.visitation_denied_reason as ReactNode} span="full" />
            ) : null}
            <GridItem label="Parenting time" value={p.parenting_time_schedule as ReactNode} span="full" />
          </InfoGrid>
        </Section>
      )}

      <Section title="Tax Information" editHref={edit("tax-information")}>
        <InfoGrid>
          <GridItem
            label="Going forward"
            value={
              t.going_forward_filing === "separate" || t.filing_status === "separate"
                ? "File separate federal and state returns"
                : t.going_forward_filing === "joint" || t.filing_status === "joint"
                  ? "Continue filing jointly"
                  : ((t.going_forward_filing as ReactNode) ?? (t.filing_status as ReactNode))
            }
          />
          <GridItem
            label="Previous years"
            value={
              t.previous_years_filing === "joint"
                ? "File joint federal and state returns"
                : t.previous_years_filing === "separate"
                  ? "File separate federal and state returns"
                  : t.previous_years_filing === "not_applicable"
                    ? "Not applicable / already filed"
                    : (t.previous_years_filing as ReactNode)
            }
          />
          {gates.hasCommonChildren ? (
            <>
              <GridItem
                label="How often"
                value={
                  t.claim_frequency === "every_year"
                    ? "Every year (same parent)"
                    : t.claim_frequency === "alternate_years"
                      ? "Alternate years (odd / even)"
                      : (t.claim_frequency as ReactNode)
                }
              />
              {t.claim_frequency === "every_year" ? (
                <GridItem
                  label="Claimed by"
                  value={
                    t.dependents_claimed_by === "client"
                      ? "Me"
                      : t.dependents_claimed_by === "spouse"
                        ? "Spouse"
                        : (t.dependents_claimed_by as ReactNode)
                  }
                />
              ) : null}
              {t.claim_frequency === "alternate_years" ? (
                <GridItem
                  label="Even years"
                  value={
                    t.even_year_claimant === "client"
                      ? "Me"
                      : t.even_year_claimant === "spouse"
                        ? "Spouse"
                        : (t.even_year_claimant as ReactNode)
                  }
                />
              ) : null}
            </>
          ) : null}
          <GridItem label="Notes" value={t.notes as ReactNode} span="full" />
        </InfoGrid>
      </Section>

      <Section title="Community Property" editHref={edit("community-property")}>
        <InfoGrid>
          <GridItem
            label="Has community property"
            value={
              gates.hasCommunityProperty === true
                ? "Yes"
                : gates.hasCommunityProperty === false
                  ? "No"
                  : null
            }
          />
        </InfoGrid>
      </Section>

      {gates.hasCommunityProperty !== false ? (
        <>
          <Section title="Real Estate" editHref={edit("real-estate")}>
            {!gates.hasRealEstate ? <EmptyNote>No real estate.</EmptyNote> : null}
            {records.real_estate.length > 0 ? (
              <RecordList>
                {records.real_estate.map(
                  (
                    r: {
                      id: string;
                      address: string | null;
                      estimated_value: number | null;
                      assigned_to: string | null;
                    },
                    index
                  ) => (
                    <RecordBlock key={r.id} title={r.address || `Property ${index + 1}`}>
                      <InfoGrid>
                        <GridItem label="Address" value={r.address} span="full" />
                        <GridItem label="Estimated value" value={money(r.estimated_value)} />
                        <GridItem
                          label="Proposed division"
                          value={dispositionLabel(r.assigned_to)}
                        />
                      </InfoGrid>
                    </RecordBlock>
                  )
                )}
              </RecordList>
            ) : null}
          </Section>

          <Section title="Vehicles" editHref={edit("vehicles")}>
            {!gates.hasVehicles ? <EmptyNote>No vehicles.</EmptyNote> : null}
            {records.vehicles.length > 0 ? (
              <RecordList>
                {records.vehicles.map(
                  (
                    v: {
                      id: string;
                      year: number | null;
                      make: string | null;
                      model: string | null;
                      estimated_value: number | null;
                      assigned_to: string | null;
                    },
                    index
                  ) => (
                    <RecordBlock
                      key={v.id}
                      title={[v.year, v.make, v.model].filter(Boolean).join(" ") || `Vehicle ${index + 1}`}
                    >
                      <InfoGrid>
                        <GridItem label="Estimated value" value={money(v.estimated_value)} />
                        <GridItem
                          label="Proposed division"
                          value={dispositionLabel(v.assigned_to)}
                        />
                      </InfoGrid>
                    </RecordBlock>
                  )
                )}
              </RecordList>
            ) : null}
          </Section>

          <Section title="Retirement" editHref={edit("retirement")}>
            {!gates.hasRetirementAccounts ? <EmptyNote>No retirement accounts.</EmptyNote> : null}
            {records.retirement_accounts.length > 0 ? (
              <RecordList>
                {records.retirement_accounts.map(
                  (
                    r: {
                      id: string;
                      plan_type: string | null;
                      approximate_value: number | null;
                      owner_party: string | null;
                    },
                    index
                  ) => (
                    <RecordBlock key={r.id} title={r.plan_type || `Account ${index + 1}`}>
                      <InfoGrid>
                        <GridItem label="Approximate value" value={money(r.approximate_value)} />
                        <GridItem label="Owner" value={r.owner_party} />
                      </InfoGrid>
                    </RecordBlock>
                  )
                )}
              </RecordList>
            ) : null}
          </Section>

          <Section title="Community Debts" editHref={edit("community-debts")}>
            {!gates.hasCommunityDebts ? <EmptyNote>No community debts.</EmptyNote> : null}
            {records.community_debts.length > 0 ? (
              <RecordList>
                {records.community_debts.map(
                  (
                    d: {
                      id: string;
                      creditor: string | null;
                      amount_owed: number | null;
                      amount_client_pays: number | null;
                      amount_spouse_pays: number | null;
                    },
                    index
                  ) => (
                    <RecordBlock key={d.id} title={d.creditor || `Debt ${index + 1}`}>
                      <InfoGrid>
                        <GridItem label="Total owed" value={money(d.amount_owed)} />
                        <GridItem label="You pay" value={money(d.amount_client_pays)} />
                        <GridItem label="Spouse pays" value={money(d.amount_spouse_pays)} />
                      </InfoGrid>
                    </RecordBlock>
                  )
                )}
              </RecordList>
            ) : null}
          </Section>

          <Section title="Household Property" editHref={edit("household-property")}>
            {!gates.hasHouseholdProperty ? <EmptyNote>Nothing to divide.</EmptyNote> : null}
            {records.personal_property.length > 0 ? (
              <RecordList>
                {records.personal_property.map(
                  (
                    item: {
                      id: string;
                      description: string | null;
                      estimated_value: number | null;
                      assigned_to: string | null;
                    },
                    index
                  ) => (
                    <RecordBlock key={item.id} title={item.description || `Item ${index + 1}`}>
                      <InfoGrid>
                        <GridItem label="Estimated value" value={money(item.estimated_value)} />
                        <GridItem
                          label="Proposed division"
                          value={dispositionLabel(item.assigned_to)}
                        />
                      </InfoGrid>
                    </RecordBlock>
                  )
                )}
              </RecordList>
            ) : null}
          </Section>
        </>
      ) : null}

      <Section title="Separate Property" editHref={edit("separate-property")}>
        {!gates.hasSeparateProperty ? <EmptyNote>No separate property.</EmptyNote> : null}
        {records.separate_property.length > 0 ? (
          <RecordList>
            {records.separate_property.map(
              (
                item: {
                  id: string;
                  description: string | null;
                  estimated_value: number | null;
                  owner_party: string | null;
                },
                index
              ) => (
                <RecordBlock key={item.id} title={item.description || `Item ${index + 1}`}>
                  <InfoGrid>
                    <GridItem label="Estimated value" value={money(item.estimated_value)} />
                    <GridItem label="Owner" value={item.owner_party} />
                  </InfoGrid>
                </RecordBlock>
              )
            )}
          </RecordList>
        ) : null}
      </Section>

      <Section title="Separate Debts" editHref={edit("separate-debts")}>
        {!gates.hasSeparateDebts ? <EmptyNote>No separate debts.</EmptyNote> : null}
        {records.separate_debts.length > 0 ? (
          <RecordList>
            {records.separate_debts.map(
              (
                d: {
                  id: string;
                  description: string | null;
                  amount_owed: number | null;
                  owner_party: string | null;
                },
                index
              ) => (
                <RecordBlock key={d.id} title={d.description || `Debt ${index + 1}`}>
                  <InfoGrid>
                    <GridItem label="Amount owed" value={money(d.amount_owed)} />
                    <GridItem label="Owner" value={d.owner_party} />
                  </InfoGrid>
                </RecordBlock>
              )
            )}
          </RecordList>
        ) : null}
      </Section>
    </div>
  );
}