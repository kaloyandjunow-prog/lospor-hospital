import type React from "react"
import type { useTimetableDrag } from "@/components/intraop/use-timetable-drag"

type Drag = ReturnType<typeof useTimetableDrag>

/**
 * The drag that stretches an agent's bar to the right (its grip) and where it can be dropped: the handlers the agent lane
 * hands to its cells. Dropping on a column ends the agent there (`handleEndDrop`).
 */
export function agentExtendDragHandlers(
  [drag, dragActions]: Drag,
  handleEndDrop: (kind: "agent", id: string, col: number) => void,
) {
  return {
    onGripDragStart(e: React.DragEvent, startCol: number) {
      e.dataTransfer.setData("extend-agent", String(startCol))
      e.dataTransfer.effectAllowed = "move"
      dragActions.agentExtendStart(startCol)
    },
    onAgentCellDragOver(e: React.DragEvent, col: number) {
      if (drag.extendingAgent === null) return
      e.preventDefault()
      e.stopPropagation()
      // Retracting past the start would give the segment a negative length, so
      // the hover clamps to the column it began in.
      dragActions.agentExtendHover(Math.max(col, drag.extendingAgent))
    },
    onAgentCellDrop(e: React.DragEvent, col: number) {
      if (drag.extendingAgent === null) return
      e.preventDefault()
      const startCol = parseInt(e.dataTransfer.getData("extend-agent"))
      if (isNaN(startCol)) return
      handleEndDrop("agent", String(startCol), col)
      dragActions.agentExtendEnd()
    },
    onAgentDragEnd() { dragActions.agentExtendEnd() },
  }
}
