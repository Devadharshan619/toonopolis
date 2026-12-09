import { MessageCircle, Play, Clapperboard, Hand, X } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { LOCATION_BY_ID } from '@/game/world/cityLayout'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'

/** Right panel: what you can do here — location actions, people to talk to, stories to start. */
export function InteractionPanel({ embedded = false }: { embedded?: boolean }) {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  if (!hud?.player || hud.scene) return null
  const p = hud.player
  const loc = p.locationId ? LOCATION_BY_ID[p.locationId] : null
  const storiesHere = loc ? hud.stories.filter((s) => s.available && s.location.includes(loc.id)).slice(0, 3) : []
  const busy = !!p.action || !!p.travel
  const empty = !hud.pendingStory && !hud.actions.length && !hud.nearby.characters.length && !hud.nearby.npc && !storiesHere.length
  if (empty) return null
  return (
    <section className={embedded ? '' : 'panel scroll-thin pointer-events-auto max-h-[52vh] w-full max-w-[300px] overflow-y-auto p-3'} aria-label="Interactions" data-testid="interaction-panel">
      {hud.pendingStory && (
        <div className="mb-2 rounded-xl bg-kumkum/85 p-2 text-sm" role="status">
          <div className="flex items-center gap-2 font-display font-bold">
            <Clapperboard size={16} aria-hidden /> {tx(hud.pendingStory.title, lang)}
          </div>
          <div className="text-xs opacity-90">{lang === 'ta' ? `${Math.ceil(hud.pendingStory.inSeconds)} வினாடிகளில் தொடங்கும்` : `Starting in ${Math.ceil(hud.pendingStory.inSeconds)}s`}</div>
          <div className="mt-1.5 flex gap-1.5">
            <button className="btn btn-primary px-2 py-0.5 text-xs" onClick={() => act((w) => w.pendingStory && w.playStory(w.pendingStory.story.id))} data-testid="play-pending">
              <Play size={13} /> {lang === 'ta' ? 'இப்போதே' : 'Play now'}
            </button>
            <button className="btn btn-ghost px-2 py-0.5 text-xs" onClick={() => act((w) => (w.pendingStory = null))}>
              <X size={13} /> {lang === 'ta' ? 'வேண்டாம்' : 'Not now'}
            </button>
          </div>
        </div>
      )}
      {loc && hud.actions.length > 0 && (
        <div className="mb-2">
          <h3 className="mb-1 font-display text-sm font-bold text-marigold-soft">
            {loc.icon} {tx(loc.name, lang)}
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {hud.actions.map((a) => (
              <button
                key={a.id}
                disabled={!!a.disabled || busy}
                title={a.disabled ? tx(a.disabled, lang) : `${a.minutes} min${a.cost ? ` · ₹${a.cost}` : ''}`}
                onClick={() => act((w) => w.doAction(a.id))}
                className="flex items-center gap-1.5 rounded-xl border-2 border-plum-950 bg-plum-700/80 px-2 py-1.5 text-left text-xs font-semibold transition hover:bg-plum-500 disabled:opacity-40"
                data-testid={`action-${a.id}`}
              >
                <span aria-hidden className="text-base">
                  {a.icon}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  {tx(a.label, lang)}
                  <span className="block text-[10px] font-normal opacity-70">
                    {a.minutes}m{a.cost ? ` · ₹${a.cost}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {storiesHere.length > 0 && (
        <div className="mb-2">
          <h3 className="mb-1 font-display text-sm font-bold text-marigold-soft">{lang === 'ta' ? 'இங்கே நடக்கக்கூடிய கதைகள்' : 'Stories here'}</h3>
          {storiesHere.map((s) => (
            <button key={s.id} onClick={() => act((w) => w.playStory(s.id))} className="mb-1 flex w-full items-center gap-2 rounded-xl bg-plum-950/50 px-2 py-1.5 text-left text-xs hover:bg-plum-700" data-testid={`story-here-${s.id}`}>
              <Clapperboard size={14} aria-hidden className="shrink-0 text-marigold" />
              <span className="font-semibold">{tx(s.title, lang)}</span>
            </button>
          ))}
        </div>
      )}
      {(hud.nearby.characters.length > 0 || hud.nearby.npc) && (
        <div>
          <h3 className="mb-1 font-display text-sm font-bold text-marigold-soft">{lang === 'ta' ? 'அருகில்' : 'Nearby'}</h3>
          <div className="flex flex-wrap gap-1.5">
            {hud.nearby.characters.map((id) => (
              <button key={id} onClick={() => act((w) => w.chatWith(id))} className="chip hover:bg-plum-500" style={{ borderColor: CHARACTER_BY_ID[id].color }} data-testid={`chat-${id}`}>
                <MessageCircle size={12} aria-hidden /> {lang === 'en' ? CHARACTER_BY_ID[id].name.en : CHARACTER_BY_ID[id].name.ta}
              </button>
            ))}
            {hud.nearby.npc && (
              <button
                className="chip hover:bg-plum-500"
                onClick={() =>
                  act((w) => {
                    const n = w.nearbyInteractables().npc
                    if (n) w.talkToNPC(n)
                  })
                }
              >
                <Hand size={12} aria-hidden /> {tx(hud.nearby.npc.role, lang)}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

/** Mobile: compact button that opens the interactions sheet, with a count of available options. */
export function InteractionButton() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  if (!hud?.player || hud.scene) return null
  const loc = hud.player.locationId
  const n = hud.actions.length + hud.nearby.characters.length + (hud.nearby.npc ? 1 : 0) + (loc ? hud.stories.filter((s) => s.available && s.location.includes(loc)).length : 0)
  if (!n && !hud.pendingStory) return null
  return (
    <button className={`btn pointer-events-auto px-3 py-1.5 text-sm ${hud.pendingStory ? 'btn-red animate-pulse' : 'btn-primary'}`} onClick={() => useApp.getState().setPanel('actions')} data-testid="mobile-actions">
      <Clapperboard size={15} /> {lang === 'ta' ? 'செயல்கள்' : 'Actions'} ({n})
    </button>
  )
}
