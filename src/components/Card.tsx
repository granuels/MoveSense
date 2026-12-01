/**
 * Card.tsx — the paper panel every section sits in, with an optional heading.
 *
 * The look (paper colour, thin gold double frame) is the `.card` class in
 * globals.css. The heading is set in Cinzel capitals between two thin gold
 * rules, like a title on a manuscript page. One component for all panels
 * keeps every section consistent.
 *
 * COLLAPSIBLE: pass `open` + `onToggle` and the heading becomes a button
 * with a ▾ chevron; the card's body is shown only while open (used for
 * "Your best moves", which is optional help).
 */
import type { ReactNode } from "react";

type Props = {
  title?: string;
  children: ReactNode;
  className?: string;
  open?: boolean; // collapsible cards only
  onToggle?: () => void;
};

export function Card({ title, children, className = "", open = true, onToggle }: Props) {
  const heading = (
    <>
      <span className="h-px flex-1 bg-gilt/40" />
      <h2 className="font-display text-[13px] font-bold tracking-[0.2em] text-ink uppercase">{title}</h2>
      {onToggle && (
        <span aria-hidden className={`text-xs text-gilt transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      )}
      <span className="h-px flex-1 bg-gilt/40" />
    </>
  );
  return (
    <section className={`card flex flex-col ${className}`}>
      {title &&
        (onToggle ? (
          <button onClick={onToggle} aria-expanded={open} className={`flex items-center gap-3 px-5 pt-4 ${open ? "pb-1" : "pb-4"} hover:opacity-80`}>
            {heading}
          </button>
        ) : (
          <div className="flex items-center gap-3 px-5 pt-4 pb-1">{heading}</div>
        ))}
      {open && children}
    </section>
  );
}
