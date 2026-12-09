import { test, expect, type Page } from '@playwright/test'

/** Console errors and uncaught exceptions are collected for every test and must be empty. */
function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

async function enterCity(page: Page, id = 'arun') {
  await page.goto('/')
  await page.getByTestId('start-exploring').click()
  await page.getByTestId(`char-card-${id}`).click()
  await page.getByTestId('enter-city-quick').click()
  await expect(page.getByTestId('city-screen')).toBeVisible()
  await expect(page.getByTestId('city-loading')).toBeHidden({ timeout: 60_000 })
}

/** Close whichever drawer/sheet is open (works on all viewports). */
async function closePanel(page: Page) {
  await page.keyboard.press('Escape')
}

test('full flow: intro → selection → profile → city', async ({ page }) => {
  const errors = trackErrors(page)
  await page.goto('/')
  await expect(page.getByText('TOONOPOLIS').first()).toBeVisible()
  await expect(page.getByText(/(Refreshing the page|பக்கத்தைப் புதுப்பித்தால்)/)).toBeVisible()
  await page.getByTestId('start-exploring').click()
  for (const id of ['arun', 'priya', 'raju', 'meena', 'murugan', 'kavitha', 'raman', 'divya', 'bala', 'lakshmi']) await expect(page.getByTestId(`char-card-${id}`)).toBeVisible()
  await page.getByTestId('char-card-meena').click()
  await page.getByTestId('view-profile').click()
  await expect(page.getByTestId('character-preview')).toBeVisible()
  await page.getByTestId('enter-city').click()
  await expect(page.getByTestId('city-loading')).toBeHidden({ timeout: 60_000 })
  await expect(page.getByTestId('city-canvas')).toBeVisible()
  await expect(page.getByTestId('clock')).toBeVisible()
  await expect(page.getByTestId('player-name')).toContainText('மீனா')
  // the shared clock advances
  const t0 = await page.getByTestId('clock').innerText()
  await page.getByTestId('speed-8').click()
  await expect.poll(async () => page.getByTestId('clock').innerText(), { timeout: 20_000 }).not.toBe(t0)
  expect(errors).toEqual([])
})

test('map navigation: pick a destination, preview, travel, cancel', async ({ page, isMobile }) => {
  const errors = trackErrors(page)
  await enterCity(page, 'arun')
  await page.getByTestId('nav-map').click()
  await expect(page.getByTestId('map-panel')).toBeVisible()
  await page.getByTestId('map-loc-hospital').click({ force: isMobile })
  await expect(page.getByTestId('route-preview')).toBeAttached()
  await page.getByTestId('mode-walk').click()
  await expect(page.getByTestId('route-eta')).toContainText('min')
  await page.getByTestId('mode-bus').click()
  await expect(page.getByTestId('route-eta')).toContainText('min')
  await page.getByTestId('go-button').click()
  await expect(page.getByTestId('map-panel')).toBeHidden()
  await expect(page.getByTestId('travel-status')).toBeVisible()
  await page.getByTestId('cancel-travel').click()
  await expect(page.getByTestId('travel-status')).toBeHidden()
  expect(errors).toEqual([])
})

test('character switching keeps the same world', async ({ page }) => {
  const errors = trackErrors(page)
  await enterCity(page, 'arun')
  await page.getByTestId('speed-0').click()
  const time = await page.getByTestId('clock').innerText()
  await page.getByTestId('switch-character').click()
  await page.getByTestId('switch-bala').click()
  await expect(page.getByTestId('player-name')).toContainText('பாலா')
  // paused clock unchanged by the switch → same world, not a reset
  expect(await page.getByTestId('clock').innerText()).toBe(time)
  expect(errors).toEqual([])
})

test('weather, festivals and stories can be driven from the calendar', async ({ page }) => {
  const errors = trackErrors(page)
  await enterCity(page, 'arun')
  await page.getByTestId('nav-calendar').click()
  await page.getByTestId('weather-heavyRain').click()
  await expect(page.getByTestId('weather')).toContainText(/(கனமழை|Heavy)/)
  // Heavy rain in the monsoon season may start the Great Monsoon arc by itself; otherwise start it.
  const arc = page.getByTestId('start-arc-monsoon')
  if (await arc.isEnabled()) await arc.click()
  await expect(arc).toBeDisabled()
  await closePanel(page)
  await page.getByTestId('nav-stories').click()
  await expect(page.getByTestId('stories-panel')).toBeVisible()
  const play = page.locator('[data-testid^="play-"]:not([disabled])').first()
  await expect(play).toBeVisible()
  await play.click()
  await expect(page.getByTestId('story-overlay')).toBeVisible()
  await page.getByTestId('scene-skip').click()
  await expect(page.getByTestId('scene-done')).toBeVisible()
  await page.getByTestId('scene-continue').click()
  await expect(page.getByTestId('story-overlay')).toBeHidden()
  expect(errors).toEqual([])
})

test('session reset: refresh and End session both start a brand-new world', async ({ page }) => {
  const errors = trackErrors(page)
  await enterCity(page, 'raju')
  // No hidden persistence of any kind
  const storage = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    cookie: document.cookie,
    idb: (await indexedDB.databases?.())?.length ?? 0,
  }))
  expect(storage).toEqual({ local: 0, session: 0, cookie: '', idb: 0 })
  await page.reload()
  await expect(page.getByTestId('start-exploring')).toBeVisible()
  await expect(page.getByTestId('city-screen')).toHaveCount(0)
  await enterCity(page, 'divya')
  await page.getByTestId('nav-settings').click()
  await page.getByTestId('end-session').click()
  await page.getByTestId('confirm-end-session').click()
  await expect(page.getByTestId('start-exploring')).toBeVisible()
  expect(errors).toEqual([])
})

test('layout fits the viewport without page scroll', async ({ page }) => {
  const errors = trackErrors(page)
  await enterCity(page, 'priya')
  const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }))
  expect(dims.sw).toBeLessThanOrEqual(dims.cw)
  expect(dims.sh).toBeLessThanOrEqual(dims.ch)
  await expect(page.getByTestId('character-panel')).toBeInViewport()
  // Phones and touch tablets get the touch layout; desktops the keyboard/mouse bar.
  const touchLayout = (await page.getByTestId('joystick').count()) > 0
  if (touchLayout) {
    await expect(page.getByTestId('joystick')).toBeVisible()
    await expect(page.getByTestId('mobile-interact')).toBeVisible()
  } else {
    await expect(page.getByTestId('interact-button')).toBeVisible()
    await expect(page.getByTestId('minimap')).toBeVisible()
  }
  expect(errors).toEqual([])
})
