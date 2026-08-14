export function PlaceholderPage({ title, phase }: { title: string; phase: string }) {
  return <><h1>{title}</h1><div className="placeholder"><h2>Foundation ready</h2><p>Detailed {title.toLowerCase()} operations are coming in {phase}.</p></div></>
}
