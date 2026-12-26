import type { ContextWarning } from "@lospor/core/drug-context-warnings"

/** Warnings that need the patient and not only the drug (10.18.0): read, never answered, and nothing is blocked. */
export function ContextWarnings({ warnings, isBg }: { warnings: readonly ContextWarning[]; isBg: boolean }) {
  return warnings.map(warning => (
    <p key={warning.key} role="alert" data-testid={`context-warning-${warning.key}`}
      className="text-xs font-semibold rounded-lg px-3 py-2 mb-2 bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800">
      ⚠ {isBg ? warning.labelBg : warning.label}
    </p>
  ))
}
