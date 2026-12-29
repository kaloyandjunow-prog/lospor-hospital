import { useEffect, useRef, useState } from "react"
import { Platform, Text, TouchableOpacity, View } from "react-native"
import { AppModal } from "@/components/AppModal"
import { readAccountLinkQr } from "@/lib/account-link-scan"
import type { TranslationKey } from "@/lib/preferences-context"
import { startQrCamera, type QrCameraStop } from "@/lib/qr-camera-web"
import { colors, useShade } from "@/theme/colors"

/**
 * The sign-in screen's "Scan the access code" (1.24.1): the one-time link an administrator issues in Status, read
 * from its QR code by the app itself, for a tablet in kiosk mode that has no camera app or browser to open it with.
 * The camera is the browser's, so it is offered in the PWA only, as the questionnaire scan is.
 */
export function AccountLinkScan({ t }: { t: (key: TranslationKey) => string }) {
  const [open, setOpen] = useState(false)
  if (Platform.OS !== "web") return null
  return (
    <>
      <TouchableOpacity testID="account-link-scan" accessibilityRole="button" onPress={() => setOpen(true)}
        style={{ marginTop: 18, minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ color: colors.primary, fontSize: 22 }}>⌗</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.primary, fontSize: 15, fontWeight: "800" }}>{t("accountLinkScan")}</Text>
          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{t("accountLinkScanHint")}</Text>
        </View>
      </TouchableOpacity>
      {open ? <ScanCamera t={t} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function ScanCamera({ t, onClose }: { t: (key: TranslationKey) => string; onClose: () => void }) {
  // On the web a View is a DOM element: the camera's picture goes in it.
  const host = useRef<HTMLElement | null>(null)
  const shade = useShade()
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)
  useEffect(() => {
    let stop: QrCameraStop = () => {}
    let cancelled = false
    const node = host.current
    if (!node) return
    void startQrCamera(node, text => {
      if (handled.current || cancelled) return
      const result = readAccountLinkQr(text, window.location.origin)
      if (!result.ok) {
        setMessage(t(result.reason === "other-address" ? "accountLinkOtherAddress" : "accountLinkNotOurs"))
        return
      }
      handled.current = true
      stop()
      // The password page is the web app's, on this same address: the kiosk's one window goes there.
      window.location.assign(result.url)
    }, () => setMessage(t("accountLinkNoCamera"))).then(stopper => { if (cancelled) stopper(); else stop = stopper })
    return () => { cancelled = true; stop() }
  }, [t])
  return (
    <AppModal visible transparent animationType="fade" onRequestClose={onClose}>
      <View testID="account-link-camera" style={{ flex: 1, backgroundColor: shade("#050505") }}>
        <View ref={node => { host.current = node as unknown as HTMLElement | null }} style={{ flex: 1 }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 20, gap: 12, backgroundColor: shade("#050505") + "99" }}>
          <Text accessibilityLiveRegion="polite" style={{ color: shade("#fefefe"), fontSize: 16, fontWeight: "700", textAlign: "center" }}>{message ?? t("accountLinkScanAim")}</Text>
          <TouchableOpacity accessibilityRole="button" testID="account-link-camera-close" onPress={onClose}
            style={{ minHeight: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: shade("#fefefe") }}>
            <Text style={{ color: shade("#fefefe"), fontSize: 16, fontWeight: "800" }}>{t("accountLinkClose")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AppModal>
  )
}
