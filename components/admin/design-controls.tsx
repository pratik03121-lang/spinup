import { componentColors, palette, sizes, type Components, type Palette } from "@/lib/sites/design";
import type { ThemeTokens } from "@/lib/sites/types";
import { AdminField } from "./fields";

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hex = value.length === 4 ? value.replace(/[0-9a-f]/gi, c => c + c) : value;
  return <AdminField label={label}><input className="admin-input" type="color" value={hex} onChange={e => onChange(e.target.value)} /></AdminField>;
}

export function DesignControls({ tokens, change }: { tokens: ThemeTokens; change: (value: Components) => void }) {
  const settings = tokens.components ?? {};
  return <section className="admin-form__section">
    <h2>Header, footer, buttons &amp; forms</h2>
    <p className="admin-hint">Colors inherit the main palette until you override them. Save and open the full preview to see all components.</p>
    <div className="admin-form__grid">
      {(Object.keys(componentColors) as (keyof typeof componentColors)[]).map(key => {
        const [label, fallback] = componentColors[key];
        return <Color key={key} label={label} value={settings[key] ?? tokens[fallback]} onChange={v => change({ ...settings, [key]: v })} />;
      })}
      {(Object.keys(sizes) as (keyof typeof sizes)[]).map(key => {
        const [label, min, max, fallback] = sizes[key];
        const size = settings[key] ?? fallback;
        return <AdminField key={key} label={`${label} · ${size}px`}>
          <input type="range" min={min} max={max} value={size} onChange={e => change({ ...settings, [key]: Number(e.target.value) })} />
        </AdminField>;
      })}
      {(["sticky", "uppercase", "mobileBar", "stackForms"] as const).map(key => <label className="admin-check" key={key}>
        <input type="checkbox" checked={settings[key] ?? (key !== "stackForms")} onChange={e => change({ ...settings, [key]: e.target.checked })} />
        {{ sticky: "Sticky header", uppercase: "Uppercase navigation & buttons", mobileBar: "Mobile quick actions", stackForms: "Stack forms vertically" }[key]}
      </label>)}
    </div>
    <button type="button" className="admin-button" onClick={() => change({})}>Reset component overrides</button>
  </section>;
}

export function SectionColors({ tokens, value, change }: { tokens: ThemeTokens; value?: Palette; change: (v?: Palette) => void }) {
  return <details className="admin-panel">
    <summary>Section colors {value && "· customized"}</summary>
    <div className="admin-form__grid">{(Object.keys(palette) as (keyof Palette)[]).map(key =>
      <Color key={key} label={palette[key]} value={value?.[key] ?? tokens[key]} onChange={v => change({ ...value, [key]: v })} />
    )}</div>
    <button type="button" className="admin-button" onClick={() => change()}>Use theme colors</button>
  </details>;
}
