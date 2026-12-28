import type { Metadata, Viewport } from "next"
import "./globals.css"
import { Toaster } from "@/components/ui/sonner"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages, getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { GestureGuard } from "@/components/GestureGuard"
import { GlobalInteractionGuards } from "@/components/GlobalInteractionGuards"
import { parseUiScale, uiScaleFontSize, UI_SCALE_COOKIE } from "@/lib/ui-scale"

// --font-sans and --font-geist-mono are declared in globals.css, alongside the
// @font-face rules that load them from /public/fonts. See the note there for
// why they are not fetched from Google at build time.

export const viewport: Viewport = {
  themeColor: "#090b0c",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  viewportFit: "cover",
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata")
  return {
    title: t("title"),
    description: t("description"),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [
        { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
      shortcut: "/icons/icon-192.png",
    },
    appleWebApp: {
      capable: true,
      title: "LOSPOR",
      statusBarStyle: "black-translucent",
    },
    formatDetection: { telephone: false },
    other: {
      "mobile-web-app-capable": "yes",
      "msapplication-TileColor": "#090b0c",
    },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale    = await getLocale()
  const messages  = await getMessages()
  const jar       = await cookies()
  const themeCookie = jar.get("theme")?.value
  const isDark      = themeCookie !== "light" // default to dark when no cookie set
  // The display size, drawn from the first frame like the theme (10.0.0).
  const uiFontSize  = uiScaleFontSize(parseUiScale(jar.get(UI_SCALE_COOKIE)?.value))

  return (
    <html lang={locale} className={`h-full antialiased${isDark ? " dark" : ""}`} style={uiFontSize ? { fontSize: uiFontSize } : undefined} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider messages={messages}>
          {children}
          {/* In the middle: at the right it covered the menu and the top of the side panel (10.19.2). */}
          <Toaster richColors position="top-center" />
        </NextIntlClientProvider>
        <GestureGuard />
        <GlobalInteractionGuards />
      </body>
    </html>
  )
}
