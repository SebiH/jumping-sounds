"use client"

interface SensorValuesProps {
  title: string
  values: { x: number; y: number; z: number } | { alpha: number; beta: number; gamma: number }
  unit: string
}

export function SensorValues({ title, values, unit }: SensorValuesProps) {
  const isOrientation = "alpha" in values

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="grid grid-cols-3 gap-2">
        {isOrientation ? (
          <>
            <ValueBox label="α (Alpha)" value={values.alpha} unit={unit} color="text-amber-500" />
            <ValueBox label="β (Beta)" value={values.beta} unit={unit} color="text-emerald-500" />
            <ValueBox label="γ (Gamma)" value={values.gamma} unit={unit} color="text-sky-500" />
          </>
        ) : (
          <>
            <ValueBox label="X" value={values.x} unit={unit} color="text-red-500" />
            <ValueBox label="Y" value={values.y} unit={unit} color="text-green-500" />
            <ValueBox label="Z" value={values.z} unit={unit} color="text-blue-500" />
          </>
        )}
      </div>
    </div>
  )
}

function ValueBox({
  label,
  value,
  unit,
  color,
}: {
  label: string
  value: number
  unit: string
  color: string
}) {
  return (
    <div className="rounded-md bg-secondary/50 p-2 text-center">
      <div className={`text-xs font-medium ${color}`}>{label}</div>
      <div className="mt-1 font-mono text-lg font-semibold text-foreground">
        {value.toFixed(2)}
      </div>
      <div className="text-xs text-muted-foreground">{unit}</div>
    </div>
  )
}
