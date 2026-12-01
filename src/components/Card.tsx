/**
 * Card.tsx — the paper panel every section sits in, with an optional heading.
 *
 * The look (paper colour, thin gold double frame) is the `.card` class in
 * globals.css. The heading is set in Cinzel capitals between two thin gold
 * rules, like a title on a manuscript page. One component for all panels
 * keeps every section consistent.
 *
 * `action` (optional): a small control shown at the right end of the
 * heading, e.g. the ▲ "hide" button on "Your best moves".
 */
import type { ReactNode } from "react";

type Props = {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Card({ title, action, children, className = "" }: Props) {
  return (
    <section className={`card flex flex-col ${className}`}>
      {title && (
        <div className="flex items-center gap-3 px-5 pt-4 pb-1">
          <span className="h-px flex-1 bg-gilt/40" />
          <h2 className="font-display text-[13px] font-bold tracking-[0.2em] whitespace-nowrap text-ink uppercase">{title}</h2>
          <span className="h-px flex-1 bg-gilt/40" />
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
