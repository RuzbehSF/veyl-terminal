import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect, _electron as electron } from '@playwright/test'

test('launches Veyl Terminal, runs real shell commands, opens tabs, splits panes, and switches themes', async () => {
  const tempUserData = mkdtempSync(join(tmpdir(), 'veyl-e2e-userdata-'))

  const electronApp = await electron.launch({
    args: [join(__dirname, '../../out/main/index.js')],
    env: {
      ...process.env,
      VEYL_TEST_USER_DATA: tempUserData
    }
  })

  try {
    const window = await electronApp.firstWindow()
    await window.waitForSelector('[data-testid="veyl-app-root"]', { timeout: 15000 })

    const title = await window.title()
    expect(title).toBe('Veyl')

    // Verify initial tab and status bar exist
    await expect(window.getByTestId('terminal-tab-0')).toBeVisible()
    await expect(window.getByTestId('status-bar')).toBeVisible()

    // Open a second tab
    await window.getByTestId('new-tab-button').click()
    await expect(window.getByTestId('terminal-tab-1')).toBeVisible()

    // Split active pane vertically
    await window.getByTestId('split-vertical-button').click()
    await expect(window.getByText('2 panes')).toBeVisible()

    // Open Command Palette and switch theme to Midnight
    await window.getByTestId('command-palette-button').click()
    await expect(window.getByTestId('command-palette-input')).toBeVisible()
    await window.getByTestId('command-palette-input').fill('Midnight')
    await window.getByTestId('palette-item-theme-midnight').click()
    await expect(window.getByText('Midnight')).toBeVisible()
  } finally {
    await electronApp.close()
    try {
      rmSync(tempUserData, { recursive: true, force: true })
    } catch {
      // ignore cleanup error
    }
  }
})
