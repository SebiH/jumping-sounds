import { IMUDashboard } from "@/components/imu-dashboard"
import { Activity } from "lucide-react"

export default function Home() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex items-center justify-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10">
              <Activity className="h-6 w-6 text-emerald-500" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">IMU Sensor Visualizer</h1>
          </div>
          <p className="mx-auto max-w-2xl text-muted-foreground">
            Real-time visualization of your smartphone&apos;s Inertial Measurement Unit (IMU)
            sensors. View accelerometer, gyroscope, and device orientation data with live charts
            and a 3D representation.
          </p>
        </div>

        {/* Dashboard */}
        <IMUDashboard />
      </div>
    </main>
  )
}
