import type { PanchangField } from '../api/public'

export function PanchangReadings({ fields }: { fields: PanchangField[] }) {
  if (fields.length === 1 && !fields[0].label) {
    return <div className="panchang-readings"><p data-align={fields[0].align}>{fields[0].value}</p></div>
  }
  return <dl className="stack panchang-readings">
    {fields.map((field, index) => <div key={index} data-align={field.align}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}
  </dl>
}
