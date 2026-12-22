type BrandProps = {
  name?: string;
  meta?: string;
  variant?: "platform" | "location";
};

export function Brand({
  name = "SPINUP",
  meta = "Locations",
  variant = "platform",
}: BrandProps) {
  if (variant === "location") {
    return (
      <span className="brand brand--location">
        <span className="brand__name">{name}</span>
        <span className="brand__meta">{meta}</span>
      </span>
    );
  }

  return (
    <span className="brand brand--platform">
      <span className="brand__word">{name}</span>
      <span className="brand__dot" aria-hidden="true" />
      <span className="brand__meta">{meta}</span>
    </span>
  );
}
