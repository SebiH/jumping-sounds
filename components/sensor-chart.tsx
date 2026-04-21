"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts"

interface SensorChartProps {
  data: Array<{ time: number; x: number; y: number; z: number }>
  title: string
  unit: string
}

export function SensorChart({ data, title, unit }: SensorChartProps) {
  return (
    <div className="w-full">
      <h3 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h3>
      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.3} />
            <XAxis
              dataKey="time"
              stroke="#6b7280"
              fontSize={10}
              tickFormatter={(value) => `${value.toFixed(0)}s`}
            />
            <YAxis stroke="#6b7280" fontSize={10} tickFormatter={(value) => value.toFixed(1)} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1f2937",
                border: "1px solid #374151",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              labelFormatter={(value) => `Time: ${Number(value).toFixed(2)}s`}
              formatter={(value: number) => [`${value.toFixed(2)} ${unit}`, ""]}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line
              type="monotone"
              dataKey="x"
              stroke="#ef4444"
              strokeWidth={2}
              dot={false}
              name="X"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="y"
              stroke="#22c55e"
              strokeWidth={2}
              dot={false}
              name="Y"
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="z"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
              name="Z"
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
