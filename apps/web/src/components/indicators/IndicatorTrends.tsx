"use client"

import { useTranslations } from "next-intl"
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  TREND_FIGURES, TREND_SECTIONS, trendHypotension, trendValue,
  type IndicatorConfig, type IndicatorTrends, type TrendFigure, type TrendPoint, type TrendValue,
} from "@lospor/core/indicators"
import { Panel, Section } from "@/components/indicators/IndicatorWidgets"

/**
 * The trends of the all-time report (10.10): every figure month by month, grouped as the report is, then a table by
 * year. A month of fewer than five cases is a gap, never a guess; a median carries its middle half as a band.
 */
type Translate = ReturnType<typeof useTranslations<"indicators">>

const LINE = "#3b82f6"
const BAND_COLOURS = ["#3b82f6", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4"]

function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split("-").map(Number)
  return new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)))
}

/** A value as the report writes it: a share with what it was counted from, a median with its middle half. */
export function trendText(figure: Pick<TrendFigure, "kind" | "unit">, value: TrendValue, t: Translate): string {
  // Nothing to count from is a dash; something withheld (fewer than five) says so.
  if (value.value == null) return value.of === 0 ? "—" : t("fewer")
  if (figure.kind === "share") return `${value.value} % (${value.count}/${value.of})`
  if (figure.kind === "spread") return `${value.value}${figure.unit ? ` ${figure.unit}` : ""} (${value.low}–${value.high})`
  return String(value.value)
}

function FigureChart({ points, figure, locale }: { points: TrendPoint[]; figure: TrendFigure; locale: string }) {
  const t = useTranslations("indicators")
  const data = points.map(point => {
    const value = trendValue(point, figure.id)
    return { month: monthLabel(point.key, locale), value: value.value, band: value.low != null && value.high != null ? [value.low, value.high] : null }
  })
  // Never recorded at all: said, rather than drawn as empty axes.
  if (data.every(item => item.value == null)) {
    return <p className="flex h-40 items-center justify-center text-sm text-slate-400" data-testid={`trend-${figure.id}`}>{t("trendNotRecorded")}</p>
  }
  return (
    <div className="h-40" data-testid={`trend-${figure.id}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={{ fontSize: 11 }} domain={figure.kind === "share" ? [0, 100] : ["auto", "auto"]} allowDecimals={figure.kind !== "count"} />
          <Tooltip />
          {figure.kind === "spread" && <Area dataKey="band" stroke="none" fill={LINE} fillOpacity={0.15} isAnimationActive={false} connectNulls={false} />}
          <Line dataKey="value" stroke={LINE} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} connectNulls={false}
            unit={figure.kind === "share" ? " %" : figure.unit ? ` ${figure.unit}` : undefined} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

function SeriesChart({ points, series, locale, testId, percent }: {
  points: TrendPoint[]
  series: { key: string; name: string; read: (point: TrendPoint) => number | null }[]
  locale: string
  testId: string
  percent?: boolean
}) {
  const data = points.map(point => ({ month: monthLabel(point.key, locale), ...Object.fromEntries(series.map(item => [item.key, item.read(point)])) }))
  return (
    <div className="h-48" data-testid={testId}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={{ fontSize: 11 }} domain={percent ? [0, 100] : ["auto", "auto"]} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((item, index) => (
            <Line key={item.key} dataKey={item.key} name={item.name} stroke={BAND_COLOURS[index % BAND_COLOURS.length]} strokeWidth={2} dot={{ r: 2 }}
              isAnimationActive={false} connectNulls={false} unit={percent ? " %" : undefined} />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function IndicatorTrendsSection({ trends, config, locale, bandLabel }: {
  trends: IndicatorTrends
  config: IndicatorConfig
  locale: string
  bandLabel: (key: string) => string
}) {
  const t = useTranslations("indicators")
  const { months, years } = trends
  if (months.length === 0) return null
  // Only the age bands that ever had a case with blood pressure recorded get a line.
  const bands = config.hypotensionBands.map(band => band.key)
    .filter(band => months.some(point => (trendHypotension(point, band).withHypotension.of ?? 0) > 0))

  return (
    <Section id="trends" title={t("s_trends")}>
      <p className="text-xs text-slate-500">{t("trendsNote")}</p>
      {TREND_SECTIONS.map(section => (
        <div key={section} className="space-y-3" data-testid={`trends-${section}`}>
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">{t(`trend.${section}`)}</h3>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {TREND_FIGURES.filter(figure => figure.section === section).map(figure => figure.id === "cases" ? (
              <Panel key={figure.id} title={t("trend.cases")}>
                <SeriesChart points={months} locale={locale} testId="trend-cases" series={[
                  { key: "adults", name: t("trendAdults"), read: point => point.adults },
                  { key: "children", name: t("trendChildren"), read: point => point.children },
                ]} />
              </Panel>
            ) : (
              <Panel key={figure.id} title={t(`trend.${figure.id}`)}>
                <FigureChart points={months} figure={figure} locale={locale} />
              </Panel>
            ))}
            {section === "safety" && bands.length > 0 && (
              <>
                <Panel title={t("trendHypotension")}>
                  <SeriesChart points={months} locale={locale} testId="trend-hypotension" percent
                    series={bands.map(band => ({ key: band, name: bandLabel(band), read: point => trendHypotension(point, band).withHypotension.value }))} />
                </Panel>
                <Panel title={t("trendHypotensionMinutes")}>
                  <SeriesChart points={months} locale={locale} testId="trend-hypotension-minutes"
                    series={bands.map(band => ({ key: band, name: bandLabel(band), read: point => trendHypotension(point, band).minutes.value }))} />
                </Panel>
              </>
            )}
          </div>
        </div>
      ))}

      <Panel title={t("trendYears")}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="trends-years">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1 pr-3">{t("trendFigure")}</th>
                {years.map(year => <th key={year.key} className="py-1 pr-3 text-right">{year.key}</th>)}
              </tr>
            </thead>
            <tbody>
              {TREND_FIGURES.map(figure => (
                <tr key={figure.id} className="border-t border-slate-100 dark:border-[#2a2a2a]">
                  <td className="py-1.5 pr-3">{t(`trend.${figure.id}`)}</td>
                  {years.map(year => (
                    <td key={year.key} className="py-1.5 pr-3 text-right tabular-nums whitespace-nowrap">
                      {figure.id === "cases" ? (year.cases ?? t("fewer")) : trendText(figure, trendValue(year, figure.id), t)}
                    </td>
                  ))}
                </tr>
              ))}
              {bands.map(band => (
                <tr key={band} className="border-t border-slate-100 dark:border-[#2a2a2a]">
                  <td className="py-1.5 pr-3">{t("withHypotension")} · {bandLabel(band)}</td>
                  {years.map(year => (
                    <td key={year.key} className="py-1.5 pr-3 text-right tabular-nums whitespace-nowrap">
                      {trendText({ kind: "share" }, trendHypotension(year, band).withHypotension, t)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </Section>
  )
}
