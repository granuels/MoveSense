/**
 * Card.tsx — the paper panel every section sits in, with an optional heading.
 *
 * The look (paper colour, thin gold double frame) is the `.card` class in
 * globals.css. The heading is set in Cinzel capitals between two thin gold
 * rules, like a title on a manuscript page. One component for all panels
 * keeps every section consistent.
 */
import type { ReactNode } from "react";

type Props = {
  title?: string;
  children: ReactNode;
  className?: string;
};

export function Card({ title, children, className = "" }: Props) {
  return (
    <section className={`card flex flex-col ${className}`}>
      {title && (
        <div className="flex items-center gap-3 px-5 pt-4 pb-1">
          <span className="h-px flex-1 bg-gilt/40" />
          <h2 className="font-display text-[13px] font-bold tracking-[0.2em] text-ink uppercase">{title}</h2>
          <span className="h-px flex-1 bg-gilt/40" />
        </div>
      )}
      {children}
    </section>
  );
}
