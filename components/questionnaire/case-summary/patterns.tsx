import type { ReactNode } from "react";
import Link from "next/link";

export function displayAnswer(value: ReactNode): ReactNode {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

export function Section({
  title,
  editHref,
  children,
}: {
  title: string;
  editHref?: string;
  children: ReactNode;
}) {
  return (
    <section className="ldd-q-review-section">
      <div className="ldd-q-review-section__head">
        <h3 className="ldd-q-review-section__title">{title}</h3>
        {editHref ? (
          <Link href={editHref} className="ldd-q-btn ldd-q-btn--text print:hidden">
            Edit
          </Link>
        ) : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function KVRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="ldd-q-ans-kv">
      <span className="ldd-q-ans-kv__label">{label}</span>
      <span className="ldd-q-ans-kv__value">{displayAnswer(value)}</span>
    </div>
  );
}

function KVList({ children }: { children: ReactNode }) {
  return <div className="ldd-q-ans-kv-list">{children}</div>;
}

export function PartyColumns({
  left,
  right,
  address,
}: {
  left: ReactNode;
  right: ReactNode;
  address?: { label: string; value: ReactNode };
}) {
  return (
    <>
      <div className="ldd-q-ans-split">
        <div className="ldd-q-ans-split__col">
          <KVList>{left}</KVList>
        </div>
        <hr className="ldd-q-ans-split__rule" />
        <div className="ldd-q-ans-split__col">
          <KVList>{right}</KVList>
        </div>
      </div>
      {address ? (
        <div className="ldd-q-ans-address">
          <span className="ldd-q-ans-stack__label">{address.label}</span>
          <span className="ldd-q-ans-stack__value">{displayAnswer(address.value)}</span>
        </div>
      ) : null}
    </>
  );
}

export function InfoGrid({ children }: { children: ReactNode }) {
  return <div className="ldd-q-ans-grid">{children}</div>;
}

export function GridItem({
  label,
  value,
  span,
}: {
  label: string;
  value: ReactNode;
  span?: "full" | "two";
}) {
  const spanClass =
    span === "full"
      ? " ldd-q-ans-grid__item--full"
      : span === "two"
        ? " ldd-q-ans-grid__item--span-2"
        : "";
  return (
    <div className={`ldd-q-ans-grid__item${spanClass}`}>
      <span className="ldd-q-ans-stack__label">{label}</span>
      <span className="ldd-q-ans-stack__value">{displayAnswer(value)}</span>
    </div>
  );
}

export function RecordList({ children }: { children: ReactNode }) {
  return <div className="ldd-q-ans-records">{children}</div>;
}

export function RecordBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="ldd-q-ans-record">
      <h4 className="ldd-q-ans-record__title">{title}</h4>
      {children}
    </article>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="ldd-q-ans-muted">{children}</p>;
}