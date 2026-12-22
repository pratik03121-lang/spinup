import { AdminField } from "./fields";
import { motions, ranges, type Effects, type EffectKey } from "@/lib/sites/effects";

export function EffectControls({ value = {}, inherited, onChange }: {
  value?: Effects;
  inherited?: Effects;
  onChange: (next: Effects) => void;
}) {
  const active = { ...inherited, ...value };
  return (
    <div className="admin-form__grid">
      <AdminField label="Entrance animation">
        <select className="admin-input" value={value.motion ?? (inherited ? "" : "none")}
          onChange={e => onChange({ ...value, motion: (e.target.value || undefined) as Effects["motion"] })}>
          {inherited && <option value="">Theme ({inherited.motion ?? "none"})</option>}
          {motions.map(m => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}
        </select>
      </AdminField>
      <AdminField label="Easing">
        <select className="admin-input" value={active.easing ?? "ease-out"}
          onChange={e => onChange({ ...value, easing: e.target.value as Effects["easing"] })}>
          <option value="ease-out">Ease out</option>
          <option value="ease-in-out">Ease in and out</option>
          <option value="linear">Linear</option>
        </select>
      </AdminField>
      {(Object.keys(ranges) as EffectKey[]).map(key => {
        const [label, min, max, fallback, unit] = ranges[key];
        const current = active[key] ?? fallback;
        return (
          <AdminField key={key} label={label} hint={`${current}${unit}${inherited && value[key] == null ? " · theme" : ""}`}>
            <input type="range" min={min} max={max} value={current} aria-label={label}
              onChange={e => onChange({ ...value, [key]: Number(e.target.value) })} />
          </AdminField>
        );
      })}
      <button type="button" className="admin-button" onClick={() => onChange({})}>
        {inherited ? "Use theme settings" : "Reset effects"}
      </button>
    </div>
  );
}
