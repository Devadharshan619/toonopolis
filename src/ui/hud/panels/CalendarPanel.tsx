import { CalendarDays, CloudRain, FastForward, Sparkles } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { TAMIL_MONTHS, SEASONS } from '@/config/tamilCalendar'
import { WEATHER_LABEL } from '@/game/world/WeatherEngine'
import type { WeatherType } from '@/game/core/types'
import { ARCS } from '@/game/stories/storyLibrary'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { WEATHER_ICON } from '../icons'
import { Drawer } from './Drawer'

const WEATHERS: WeatherType[] = ['sunny', 'hot', 'cloudy', 'lightRain', 'heavyRain', 'thunderstorm', 'fog', 'windy']

/** Tamil calendar, upcoming festivals (with skip-ahead), weather control and story arcs. */
export function CalendarPanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  if (!hud) return null
  const c = hud.clock
  return (
    <Drawer title={lang === 'ta' ? 'நாட்காட்டி & வானிலை' : 'Calendar & weather'} testId="calendar-panel" wide>
      <section className="mb-4">
        <div className="rounded-xl bg-plum-950/50 p-3">
          <div className="font-display text-lg font-bold">
            {tx(c.tamilMonth, lang)} {c.tamilDay}, {lang === 'ta' ? 'திருவள்ளுவர் ஆண்டு' : 'Thiruvalluvar year'} {c.tvYear}
          </div>
          <div className="text-sm">
            {tx(c.season, lang)} — {tx(c.seasonDesc, lang)}
          </div>
        </div>
        <ol className="mt-2 grid grid-cols-3 gap-1 text-[11px] sm:grid-cols-4">
          {TAMIL_MONTHS.map((m) => {
            const cur = m.name.en === c.tamilMonth.en
            return (
              <li key={m.name.en} className={`rounded-lg px-1.5 py-1 ${cur ? 'bg-marigold font-bold text-plum-950' : 'bg-plum-700/50'}`} title={tx(SEASONS[m.season].name, lang)}>
                {tx(m.name, lang)}
              </li>
            )
          })}
        </ol>
      </section>
      <section className="mb-4">
        <h3 className="mb-1 flex items-center gap-1.5 font-display font-bold text-marigold-soft">
          <Sparkles size={16} /> {lang === 'ta' ? 'வரவிருக்கும் பண்டிகைகள்' : 'Upcoming festivals'}
        </h3>
        <ul className="space-y-1.5">
          {hud.upcoming.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-xl bg-plum-700/60 px-2.5 py-1.5 text-sm">
              <CalendarDays size={15} className="shrink-0 opacity-70" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{tx(f.name, lang)}</div>
                <div className="text-[11px] opacity-70">
                  {f.dateISO} · {f.daysAway === 0 ? (lang === 'ta' ? 'இன்று' : 'today') : lang === 'ta' ? `${f.daysAway} நாட்களில்` : `in ${f.daysAway} days`}
                </div>
              </div>
              <button className="btn btn-ghost px-2 py-0.5 text-xs" disabled={!!hud.scene || f.daysAway === 0} onClick={() => act((w) => w.skipToFestival(f.id))} data-testid={`skip-${f.id}`}>
                <FastForward size={12} /> {lang === 'ta' ? 'செல்' : 'Jump'}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[11px] opacity-60">{lang === 'ta' ? 'பண்டிகை தேதிகள் கட்டமைப்பு கோப்பிலிருந்து; சந்திர நாட்காட்டி பண்டிகைகள் சரிபார்க்கப்பட்ட ஆண்டுகளுக்கு மட்டும்.' : 'Festival dates come from a config file; lunar festivals appear only for verified years.'}</p>
      </section>
      <section className="mb-4">
        <h3 className="mb-1 flex items-center gap-1.5 font-display font-bold text-marigold-soft">
          <CloudRain size={16} /> {lang === 'ta' ? 'வானிலையை மாற்று' : 'Change the weather'}
        </h3>
        <div className="grid grid-cols-4 gap-1.5">
          {WEATHERS.map((t) => {
            const I = WEATHER_ICON[t]
            return (
              <button key={t} onClick={() => act((w) => w.forceWeather(t))} aria-pressed={hud.weather.type === t} className={`flex flex-col items-center gap-0.5 rounded-xl border-2 border-plum-950 p-1.5 text-[10px] font-semibold ${hud.weather.type === t ? 'bg-marigold text-plum-950' : 'bg-plum-700/70 hover:bg-plum-500'}`} data-testid={`weather-${t}`}>
                <I size={18} aria-hidden /> {tx(WEATHER_LABEL[t], lang)}
              </button>
            )
          })}
        </div>
      </section>
      <section className="mb-4">
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'நேரம்' : 'Time'}</h3>
        <div className="flex flex-wrap gap-1.5">
          {[1, 3, 6].map((h) => (
            <button key={h} className="btn btn-ghost px-2.5 py-1 text-xs" disabled={!!hud.scene} onClick={() => act((w) => w.skipHours(h))}>
              +{h}h
            </button>
          ))}
          <button className="btn btn-ghost px-2.5 py-1 text-xs" disabled={!!hud.scene} onClick={() => act((w) => w.skipHours(((24 - w.clock.hourFloat + 6.5) % 24) || 24))}>
            {lang === 'ta' ? 'நாளை காலை' : 'Next morning'}
          </button>
        </div>
      </section>
      <section>
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'கதைத் தொடர்கள்' : 'Story arcs'}</h3>
        {ARCS.map((a) => {
          const running = hud.arcs.find((x) => x.id === a.id)
          return (
            <div key={a.id} className="rounded-xl bg-peacock/30 p-3 text-sm">
              <div className="font-display font-bold">{tx(a.title, lang)}</div>
              <p className="text-xs opacity-85">{tx(a.synopsis, lang)}</p>
              <button className="btn btn-teal mt-2 px-2.5 py-1 text-xs" disabled={!!running} onClick={() => act((w) => w.startArc(a.id))} data-testid={`start-arc-${a.id}`}>
                {running ? (lang === 'ta' ? 'நடைபெறுகிறது' : 'In progress') : lang === 'ta' ? 'தொடங்கு' : 'Start arc'}
              </button>
            </div>
          )
        })}
      </section>
    </Drawer>
  )
}
