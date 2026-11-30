const glassIndex = 1.46
const bevelWidth = 13
const opticalDepth = 20
export const dockDisplacementScale = 40

export function dockDisplacement(width: number, height: number, radius: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return undefined

  const map = context.createImageData(width, height)
  const halfWidth = width / 2
  const halfHeight = height / 2
  const corner = Math.min(radius, halfWidth, halfHeight)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + .5 - halfWidth
      const dy = y + .5 - halfHeight
      const qx = Math.abs(dx) - (halfWidth - corner)
      const qy = Math.abs(dy) - (halfHeight - corner)
      const outerX = Math.max(0, qx)
      const outerY = Math.max(0, qy)
      const cornerDistance = Math.hypot(outerX, outerY)
      const inside = corner - cornerDistance - Math.min(0, Math.max(qx, qy))
      let shiftX = 0
      let shiftY = 0

      if (inside >= 0 && inside < bevelWidth) {
        const normalX = Math.sign(dx) * (cornerDistance ? outerX / cornerDistance : Number(qx >= qy))
        const normalY = Math.sign(dy) * (cornerDistance ? outerY / cornerDistance : Number(qy > qx))
        // Snell's law through the bevel. The flat center leaves the backdrop undistorted.
        const slope = 2.6 * (1 - inside / bevelWidth) ** 2
        const incident = Math.atan(slope)
        const bent = Math.asin(Math.sin(incident) / glassIndex)
        const offset = opticalDepth * Math.tan(incident - bent)
        shiftX = -normalX * offset
        shiftY = -normalY * offset
      }

      const index = (y * width + x) * 4
      map.data[index] = 255 * (.5 + shiftX / dockDisplacementScale)
      map.data[index + 1] = 255 * (.5 + shiftY / dockDisplacementScale)
      map.data[index + 2] = 128
      map.data[index + 3] = 255
    }
  }
  context.putImageData(map, 0, 0)
  return canvas.toDataURL('image/png')
}
