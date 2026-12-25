export function attachGestures(viewer, book, turn, reduced, disabled) {
  let gesture
  viewer.onpointerdown = e => {
    if (disabled() || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, held: true, progress: 0 }
    viewer.setPointerCapture(e.pointerId)
  }
  viewer.onpointermove = e => {
    if (gesture?.id !== e.pointerId) return
    const dx = gesture.x - e.clientX
    if (!gesture.direction) {
      if (Math.abs(dx) < Math.max(9, Math.abs(gesture.y - e.clientY))) return
      gesture.direction = Math.sign(dx)
      if (!reduced.matches) turn(gesture.direction, gesture)
    }
    const distance = Math.min(viewer.clientWidth, book.offsetWidth) * .8
    gesture.progress = Math.max(0, Math.min(1, dx * gesture.direction / distance))
  }
  viewer.onlostpointercapture = viewer.onpointercancel = viewer.onpointerup = e => {
    if (gesture?.id !== e.pointerId) return
    gesture.held = false
    gesture.cancel = e.type !== 'pointerup' || gesture.progress < .14
    if (reduced.matches && !gesture.cancel) turn(gesture.direction)
    gesture = null
  }
  return () => { gesture = null }
}
