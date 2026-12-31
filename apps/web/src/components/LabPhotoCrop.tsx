"use client"

import { useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { cropPartAt, dragCropFrame, START_FRAME, type CropFrame, type CropPart } from "@/lib/crop-frame"

const CORNERS = [
  "left-0 top-0 border-l-4 border-t-4", "right-0 top-0 border-r-4 border-t-4",
  "left-0 bottom-0 border-l-4 border-b-4", "right-0 bottom-0 border-r-4 border-b-4",
]
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const WHOLE: CropPart = { left: false, right: false, top: false, bottom: false, move: true }
const FAR_CORNER: CropPart = { left: false, right: true, top: false, bottom: true, move: false }

/**
 * The photo of a lab report before anything is sent: the clinician frames the
 * results, and only what is inside the frame leaves this device. The patient's
 * name and EGN are printed on the page and nothing can redact them in an image.
 */
export function LabPhotoCrop({ url, taken, sending, error, onSend, onReplace, onClose }: {
  /** The photo on this device; give each photo its own `key`, so its frame starts afresh. */
  url: string
  /** Taken with the camera, so replacing it means taking it again. */
  taken: boolean
  sending: boolean
  error: string | null
  onSend: (frame: CropFrame) => void
  onReplace: () => void
  onClose: () => void
}) {
  const t = useTranslations()
  const [shown, setShown] = useState<"loading" | "ready" | "unreadable">("loading")
  const [frame, setFrame] = useState<CropFrame>(START_FRAME)
  const drag = useRef<{ part: CropPart; from: CropFrame; x: number; y: number; width: number; height: number } | null>(null)

  function grab(event: React.PointerEvent<HTMLDivElement>) {
    if (sending) return
    const box = event.currentTarget.getBoundingClientRect()
    if (!box.width || !box.height) return
    const part = cropPartAt((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, frame, box)
    if (!part) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = { part, from: frame, x: event.clientX, y: event.clientY, width: box.width, height: box.height }
  }

  function pull(event: React.PointerEvent<HTMLDivElement>) {
    const held = drag.current
    if (!held) return
    setFrame(dragCropFrame(held.from, held.part, (event.clientX - held.x) / held.width, (event.clientY - held.y) / held.height))
  }

  function release() { drag.current = null }

  function nudge(event: React.KeyboardEvent) {
    const step = ARROWS[event.key]
    if (!step || sending) return
    event.preventDefault()
    setFrame(current => dragCropFrame(current, event.shiftKey ? FAR_CORNER : WHOLE, step[0] * 0.02, step[1] * 0.02))
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-h-[96dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8">{t("intraop.lab.crop.title")}</DialogTitle>
          <DialogDescription>{t("intraop.lab.crop.hint")}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center">
          <div className="relative overflow-hidden rounded-md bg-slate-900 select-none">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local photo that must not go through the image server */}
            <img src={url} alt="" draggable={false} className="block max-h-[58dvh] max-w-full"
              onLoad={() => setShown("ready")} onError={() => setShown("unreadable")} />
            {shown === "ready" && (
              <div data-testid="lab-crop-surface" className="absolute inset-0 cursor-move touch-none"
                onPointerDown={grab} onPointerMove={pull} onPointerUp={release} onPointerCancel={release}>
                <div data-testid="lab-crop-frame" role="group" tabIndex={0} aria-label={t("intraop.lab.crop.frame")} onKeyDown={nudge}
                  className="absolute border border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.62)] outline-none focus-visible:border-blue-400"
                  style={{ left: `${frame.x * 100}%`, top: `${frame.y * 100}%`, width: `${frame.width * 100}%`, height: `${frame.height * 100}%` }}>
                  {CORNERS.map(corner => <span key={corner} className={`pointer-events-none absolute h-6 w-6 border-blue-400 ${corner}`} />)}
                </div>
              </div>
            )}
          </div>
        </div>
        {(error || shown === "unreadable") && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error ?? t("intraop.lab.scanFailures.imageFormat")}</p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={sending} onClick={onReplace}>
            {t(taken ? "intraop.lab.crop.retake" : "intraop.lab.crop.another")}
          </Button>
          <Button type="button" disabled={sending || shown !== "ready"} onClick={() => onSend(frame)}>
            {sending ? <><Loader2 className="h-4 w-4 animate-spin" /> {t("intraop.lab.scanning")}</> : t("intraop.lab.crop.send")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
