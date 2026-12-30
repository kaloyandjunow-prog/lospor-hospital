/** The units a dose can be entered in, when there is more than one. */
export function DoseUnitPills({ units, unit, onClass, offClass, onChange }: { units?: string[]; unit?: string; onClass: string; offClass: string; onChange?: (unit: string) => void }) {
  if (!units || units.length < 2) return null
  return (
    <div className="flex flex-wrap gap-1">
      {units.map(u => (
        <button key={u} type="button" aria-pressed={unit === u} onClick={() => onChange?.(u)}
          className={`text-xs px-1.5 py-0.5 rounded-md border transition-colors ${unit === u ? onClass : offClass}`}>
          {u}
        </button>
      ))}
    </div>
  )
}
