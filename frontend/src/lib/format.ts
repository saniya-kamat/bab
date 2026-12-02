const TZ = 'America/New_York'
const dateFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric',
})
const timeFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hour: 'numeric', minute: '2-digit',
})

// store times in UTC and shown in PVD time by default
export function formatWhen(startIso: string, endIso: string) {
  const start = new Date(startIso)
  const end = new Date(endIso)
  const startDate = dateFmt.format(start)
  const endDate = dateFmt.format(end)
  const time =
    startDate === endDate
      ? `${timeFmt.format(start)} – ${timeFmt.format(end)}`
      : `${timeFmt.format(start)} – ${endDate}, ${timeFmt.format(end)}`
  return { date: startDate, time }
}