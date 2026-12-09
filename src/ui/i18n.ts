import type { Bi, Lang, Tri } from '@/game/core/types'

/** Pick UI text for the active language. Tanglish UI falls back to English for Bi strings. */
export function tx(t: Bi | Tri | null | undefined, lang: Lang): string {
  if (!t) return ''
  if ('tg' in t) return t[lang]
  return lang === 'ta' ? t.ta : t.en
}

/** Bilingual line: primary in the chosen language with the other as a subtitle. */
export function both(t: Bi, lang: Lang): [string, string] {
  return lang === 'ta' ? [t.ta, t.en] : [t.en, t.ta]
}

export const UI = {
  startExploring: { ta: 'நகரத்தை சுற்றிப் பார்', en: 'Start Exploring' },
  about: { ta: 'பற்றி', en: 'About' },
  sound: { ta: 'ஒலி', en: 'Sound' },
  chooseCharacter: { ta: 'உங்கள் கதாபாத்திரத்தைத் தேர்ந்தெடுங்கள்', en: 'Choose your character' },
  enterCity: { ta: 'நகரத்திற்குள் நுழை', en: 'Enter City' },
  back: { ta: 'பின்செல்', en: 'Back' },
  viewProfile: { ta: 'சுயவிவரம்', en: 'View profile' },
  endSession: { ta: 'அமர்வை முடி', en: 'End session' },
  refreshNote: {
    ta: 'இந்த உலகம் உங்கள் உலாவியின் நினைவகத்தில் மட்டுமே வாழ்கிறது. பக்கத்தைப் புதுப்பித்தால் உலகம் மீண்டும் தொடங்கும்.',
    en: 'This world lives only in your browser’s memory. Refreshing the page starts a brand-new world.',
  },
} satisfies Record<string, Bi>
