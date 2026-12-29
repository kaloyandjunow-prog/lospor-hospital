import { monthYearForDate } from "@lospor/core/intraop"

/** What the intraop form holds before anything is entered or saved. */
export const intraopFormDefaults = () => ({
  monthYear: monthYearForDate(new Date()),
  drugsAdministered: [], vitals: [], positions: [], techniques: [],
  airwayDevices: [], ventilationModes: [], airwayTools: [],
  presentsIntubated: false, airwayNotApplicable: false, labResults: [],
  nbpMonitor: true, spO2Monitor: true, ecg: true,
})
