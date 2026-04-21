"use client"

import { useRef, useEffect } from "react"

interface DeviceOrientation3DProps {
  alpha: number
  beta: number
  gamma: number
}

export function DeviceOrientation3D({ alpha, beta, gamma }: DeviceOrientation3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    const centerX = width / 2
    const centerY = height / 2

    // Clear canvas
    ctx.fillStyle = "#0a0a0a"
    ctx.fillRect(0, 0, width, height)

    // Convert degrees to radians
    const alphaRad = (alpha * Math.PI) / 180
    const betaRad = (beta * Math.PI) / 180
    const gammaRad = (gamma * Math.PI) / 180

    // Phone dimensions
    const phoneWidth = 60
    const phoneHeight = 120
    const phoneDepth = 10

    // Define 3D vertices of a phone shape
    const vertices = [
      // Front face
      [-phoneWidth / 2, -phoneHeight / 2, phoneDepth / 2],
      [phoneWidth / 2, -phoneHeight / 2, phoneDepth / 2],
      [phoneWidth / 2, phoneHeight / 2, phoneDepth / 2],
      [-phoneWidth / 2, phoneHeight / 2, phoneDepth / 2],
      // Back face
      [-phoneWidth / 2, -phoneHeight / 2, -phoneDepth / 2],
      [phoneWidth / 2, -phoneHeight / 2, -phoneDepth / 2],
      [phoneWidth / 2, phoneHeight / 2, -phoneDepth / 2],
      [-phoneWidth / 2, phoneHeight / 2, -phoneDepth / 2],
    ]

    // Rotation matrices
    function rotateX(point: number[], angle: number): number[] {
      const [x, y, z] = point
      return [
        x,
        y * Math.cos(angle) - z * Math.sin(angle),
        y * Math.sin(angle) + z * Math.cos(angle),
      ]
    }

    function rotateY(point: number[], angle: number): number[] {
      const [x, y, z] = point
      return [
        x * Math.cos(angle) + z * Math.sin(angle),
        y,
        -x * Math.sin(angle) + z * Math.cos(angle),
      ]
    }

    function rotateZ(point: number[], angle: number): number[] {
      const [x, y, z] = point
      return [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
        z,
      ]
    }

    // Apply rotations (based on device orientation)
    const rotatedVertices = vertices.map((v) => {
      let point = [...v]
      point = rotateZ(point, alphaRad) // Compass direction
      point = rotateX(point, betaRad) // Front/back tilt
      point = rotateY(point, gammaRad) // Left/right tilt
      return point
    })

    // Project to 2D
    const scale = 1.5
    const projectedVertices = rotatedVertices.map((v) => {
      const z = v[2] + 300
      const factor = 300 / z
      return [centerX + v[0] * factor * scale, centerY + v[1] * factor * scale, v[2]]
    })

    // Define faces with colors
    const faces = [
      { indices: [0, 1, 2, 3], color: "#22c55e", name: "front" }, // Front - green (screen)
      { indices: [5, 4, 7, 6], color: "#374151", name: "back" }, // Back - gray
      { indices: [4, 0, 3, 7], color: "#4b5563", name: "left" }, // Left
      { indices: [1, 5, 6, 2], color: "#4b5563", name: "right" }, // Right
      { indices: [4, 5, 1, 0], color: "#6b7280", name: "top" }, // Top
      { indices: [3, 2, 6, 7], color: "#6b7280", name: "bottom" }, // Bottom
    ]

    // Calculate face depths for sorting
    const facesWithDepth = faces.map((face) => {
      const avgZ =
        face.indices.reduce((sum, i) => sum + projectedVertices[i][2], 0) /
        face.indices.length
      return { ...face, depth: avgZ }
    })

    // Sort by depth (back to front)
    facesWithDepth.sort((a, b) => a.depth - b.depth)

    // Draw faces
    facesWithDepth.forEach((face) => {
      ctx.beginPath()
      const firstPoint = projectedVertices[face.indices[0]]
      ctx.moveTo(firstPoint[0], firstPoint[1])

      for (let i = 1; i < face.indices.length; i++) {
        const point = projectedVertices[face.indices[i]]
        ctx.lineTo(point[0], point[1])
      }

      ctx.closePath()
      ctx.fillStyle = face.color
      ctx.fill()
      ctx.strokeStyle = "#1f2937"
      ctx.lineWidth = 2
      ctx.stroke()

      // Draw screen indicator on front face
      if (face.name === "front") {
        const screenPadding = 8
        ctx.beginPath()
        const corners = face.indices.map((i) => projectedVertices[i])

        // Calculate inner rectangle for screen
        const innerCorners = corners.map((_, idx) => {
          const curr = corners[idx]
          const next = corners[(idx + 1) % 4]
          const prev = corners[(idx + 3) % 4]

          const toNext = [next[0] - curr[0], next[1] - curr[1]]
          const toPrev = [prev[0] - curr[0], prev[1] - curr[1]]

          const lenNext = Math.sqrt(toNext[0] ** 2 + toNext[1] ** 2)
          const lenPrev = Math.sqrt(toPrev[0] ** 2 + toPrev[1] ** 2)

          return [
            curr[0] + (toNext[0] / lenNext) * screenPadding + (toPrev[0] / lenPrev) * screenPadding,
            curr[1] + (toNext[1] / lenNext) * screenPadding + (toPrev[1] / lenPrev) * screenPadding,
          ]
        })

        ctx.moveTo(innerCorners[0][0], innerCorners[0][1])
        for (let i = 1; i < innerCorners.length; i++) {
          ctx.lineTo(innerCorners[i][0], innerCorners[i][1])
        }
        ctx.closePath()
        ctx.fillStyle = "#16a34a"
        ctx.fill()
      }
    })

    // Draw axis indicators
    const axisLength = 40
    const axisOrigin = [centerX + 100, centerY + 80]

    // X axis (red)
    let xEnd = rotateZ(rotateX(rotateY([axisLength, 0, 0], gammaRad), betaRad), alphaRad)
    ctx.beginPath()
    ctx.moveTo(axisOrigin[0], axisOrigin[1])
    ctx.lineTo(axisOrigin[0] + xEnd[0], axisOrigin[1] + xEnd[1])
    ctx.strokeStyle = "#ef4444"
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = "#ef4444"
    ctx.font = "12px sans-serif"
    ctx.fillText("X", axisOrigin[0] + xEnd[0] + 5, axisOrigin[1] + xEnd[1])

    // Y axis (green)
    let yEnd = rotateZ(rotateX(rotateY([0, axisLength, 0], gammaRad), betaRad), alphaRad)
    ctx.beginPath()
    ctx.moveTo(axisOrigin[0], axisOrigin[1])
    ctx.lineTo(axisOrigin[0] + yEnd[0], axisOrigin[1] + yEnd[1])
    ctx.strokeStyle = "#22c55e"
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = "#22c55e"
    ctx.fillText("Y", axisOrigin[0] + yEnd[0] + 5, axisOrigin[1] + yEnd[1])

    // Z axis (blue)
    let zEnd = rotateZ(rotateX(rotateY([0, 0, axisLength], gammaRad), betaRad), alphaRad)
    ctx.beginPath()
    ctx.moveTo(axisOrigin[0], axisOrigin[1])
    ctx.lineTo(axisOrigin[0] + zEnd[0], axisOrigin[1] + zEnd[1])
    ctx.strokeStyle = "#3b82f6"
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = "#3b82f6"
    ctx.fillText("Z", axisOrigin[0] + zEnd[0] + 5, axisOrigin[1] + zEnd[1])
  }, [alpha, beta, gamma])

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={250}
      className="rounded-lg border border-border"
    />
  )
}
