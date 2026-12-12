import { reactive } from 'vue'

/** One shared tooltip for every chart. Lines are plain text (escaped by Vue). */
export const tooltip = reactive({ visible: false, x: 0, y: 0, title: '', lines: [] })

export function showTooltip(event, title, lines) {
  Object.assign(tooltip, { visible: true, x: event.clientX, y: event.clientY, title, lines })
}

export function hideTooltip() {
  tooltip.visible = false
}
