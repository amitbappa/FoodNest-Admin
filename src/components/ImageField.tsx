import { validImageUrl } from '../utils/format'
export function ImageField({ value, onChange }: { value: string; onChange(value: string): void }) {
  const valid = validImageUrl(value)
  return <div className="field full"><label htmlFor="imageUrl">Image URL <span className="optional">(interim)</span></label>
    <input id="imageUrl" value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://… or /images/…" aria-invalid={!valid} />
    {!valid && <small className="field-error">Use an HTTPS or root-relative URL.</small>}
    {valid && value && <img className="image-preview" src={value} alt="Catalog preview" />}
  </div>
}
