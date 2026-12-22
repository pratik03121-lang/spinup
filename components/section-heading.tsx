import type { ReactNode } from "react";

type SectionHeadingProps = {
  index: string;
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  tone?: "dark" | "light";
};

export function SectionHeading({
  index,
  label,
  title,
  intro,
  tone = "light",
}: SectionHeadingProps) {
  return (
    <div className={`section-heading section-heading--${tone}`}>
      <div className="section-heading__top">
        <p className="section-kicker">
          <span className="section-kicker__index">{index}</span>
          <span>{label}</span>
        </p>
        <h2 className="display section-heading__title">{title}</h2>
      </div>
      {intro && <div className="section-heading__intro">{intro}</div>}
    </div>
  );
}
