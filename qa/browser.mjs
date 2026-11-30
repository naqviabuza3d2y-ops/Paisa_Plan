import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAISAPLAN_QA_URL || 'http://127.0.0.1:4173/'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
page.setDefaultTimeout(6000)
const errors = []
page.on('pageerror', error => errors.push(error.message))
const button = name => page.getByRole('button', { name, exact: true })
const title = name => page.getByRole('heading', { name, level: 1, exact: true }).waitFor()
const shot = name => page.locator('.phone').screenshot({ path: '.qa-artifacts/current-' + name + '.png', animations: 'disabled' })

const confirmChange = scope => scope.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click()
async function launch(scope) {
  await scope.getByRole('button', {name:'Unlock', exact:true}).click()
  await scope.getByRole('button', {name:'PaisaPlan', exact:true}).click()
}

try {
  await page.goto(url)
  await page.getByRole('button', { name: /Open PaisaPlan spending summary notification/ }).waitFor()
  const notifications = page.getByRole('region', { name: 'PaisaPlan notifications' })
  assert.equal(await notifications.getByRole('button').count(), 3)
  await notifications.getByRole('button', { name: /budget reminder.*Food budget update/ }).waitFor()
  await notifications.getByRole('button', { name: /upcoming expense reminder.*Electricity bill/ }).waitFor()
  assert.match(await notifications.getByRole('button').first().evaluate(button => getComputedStyle(button).backdropFilter), /blur/)
  await page.getByRole('button', { name: /Open PaisaPlan.*unread reminders/ }).waitFor()
  await shot('lock-notification-stack')
  const other = page.locator('.lock-other-alerts summary')
  await other.click()
  assert.equal(await page.locator('.sample-notification:visible').count(), 2)
  await other.click()
  await button('Unlock').click()
  const budgetWidget = page.getByRole('button', { name: /^Open PaisaPlan budget widget/ })
  assert.match(await budgetWidget.innerText(), /Rs\. 12,500/)
  await shot('launcher-budget-widget')
  await budgetWidget.click()
  await title('Track spending')
  const imageSources = []
  const stageLogo = await page.locator('.preview-brand img').getAttribute('src')
  assert.equal(await page.locator('.preview-brand').innerText(), 'PaisaPlan')
  const canvas = await page.locator('.preview-workspace').evaluate(stage => {
    const header = getComputedStyle(stage.querySelector('.preview-toolbar'))
    const add = getComputedStyle(stage.querySelector('.preview-add'))
    const brand = getComputedStyle(stage.querySelector('.preview-brand'))
    return {
      background: getComputedStyle(stage).backgroundColor,
      gradients: getComputedStyle(stage).backgroundImage,
      button: add.backgroundColor, buttonOutline: add.borderTopWidth, brand: brand.color,
      strip: header.backgroundColor, divider: header.borderBottomWidth,
    }
  })
  assert.match(canvas.gradients, /radial-gradient/)
  delete canvas.gradients
  assert.deepEqual(canvas, {
    background: 'rgb(16, 27, 22)', button: 'rgb(40, 62, 50)', buttonOutline: '1px',
    brand: 'rgb(246, 255, 247)', strip: 'rgba(0, 0, 0, 0)', divider: '0px',
  })
  for (const [label, expected] of [['Track spending', 'expense-list'], ['See your progress', 'financial-growth'],
    ['Set savings goals', 'savings-target'], ['Record by voice', 'voice-entry']]) {
    await title(label)
    const art = page.locator('img.onboarding-art')
    await art.evaluate(image => image.decode())
    const source = await art.getAttribute('src')
    assert.ok(source.includes(expected))
    imageSources.push(source)
    const onboardingMark = page.locator('.intro-brand img')
    assert.equal(await onboardingMark.getAttribute('src'), stageLogo)
    assert.match(await onboardingMark.evaluate(img => getComputedStyle(img).filter), /drop-shadow/)
    assert.equal(await page.locator('.intro-brand b').evaluate(wordmark => getComputedStyle(wordmark).color), 'rgb(251, 255, 250)')
    const mark = await onboardingMark.boundingBox()
    const camera = await page.locator('.device-cutout').boundingBox()
    assert.ok(mark.y > camera.y + camera.height)
    assert.equal(await page.locator('.onboarding-screen .intro-card, .intro-art-main, .intro-main svg').count(), 0)
    assert.ok((await page.locator('.onboarding-screen p').innerText()).trim().length > 12)
    await shot('original-' + expected)
    if (imageSources.length < 4) await button('Continue').click()
  }
  assert.equal(new Set(imageSources).size, 4)
  await button('Set up PaisaPlan').click()
  await title('Set up PaisaPlan')
  await shot('setup')
  await button('Finish setup').click()
  await confirmChange(page)
  await title('Rs. 25,000')
  await page.getByRole('status').getByText('Setup complete.').waitFor()
  await checkToastDismiss(page)
  await shot('home')
  await page.locator('.notification-dot').waitFor()
  assert.equal(await button('Record with voice').locator('svg').count(), 1)
  const chart = page.getByRole('region', { name: 'Weekly spending infographic' })
  await chart.getByRole('button').last().click()
  assert.equal(await chart.getByRole('button').last().getAttribute('aria-pressed'), 'true')
  await chart.getByRole('button').last().click()
  await page.getByRole('button', { name: /Notifications, .* unread/ }).click()
  await page.getByRole('button', { name: 'Mark all as read' }).click()
  await confirmChange(page)
  await checkToastDismiss(page)
  await button('Go back').click()
  await page.locator('.notification-dot').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.preview-unit').count(), 1)
  assert.equal(await page.getByRole('button', { name: 'Add mockup' }).count(), 1)
  await page.screenshot({ path: '.qa-artifacts/current-desktop.png' })

  await button('History').click()
  await title('History')
  await shot('history')
  await button('Filter transactions').click()
  const filterSheet = page.getByRole('dialog', { name: 'Filter transactions' })
  await filterSheet.waitFor()
  await shot('history-filter')
  await filterSheet.getByRole('button', { name: 'Expenses', exact: true }).click()
  await filterSheet.getByRole('combobox', { name: 'Category', exact: true }).click()
  await filterSheet.getByRole('option', { name: 'Food', exact: true }).click()
  await filterSheet.getByRole('button', { name: 'Apply filters' }).click()
  await filterSheet.waitFor({ state: 'hidden' })
  assert.equal(await page.getByText('Bus fare', { exact: true }).count(), 0)
  await button('Clear filters').click()
  await button('Filter transactions').click()
  await filterSheet.waitFor()
  await page.keyboard.press('Escape')
  assert.ok(await button('Filter transactions').evaluate(el => el === document.activeElement))
  await page.getByRole('textbox', { name: 'Search transactions' }).fill('no results expected')
  await page.getByText('No transactions found').waitFor()
  await button('Clear filters').click()
  await page.getByText('Bus fare', { exact: true }).waitFor()
  await button('Budgets').click()
  await title('Budgets')
  await shot('budgets')
  const camera = await page.locator('.device-cutout').boundingBox()
  const header = await page.getByRole('heading', { name: 'Budgets', level: 1, exact: true }).boundingBox()
  assert.ok(header.y > camera.y + camera.height)
  assert.equal(await page.locator('.progress > span').first().evaluate(el => getComputedStyle(el).animationName), 'draw-progress')
  await page.getByRole('button', { name: /^Food/ }).click()
  await title('Food budget')
  await shot('budget')
  await button('View all food expenses').click()
  await title('History')
  assert.equal(await page.getByText('Bus fare', { exact: true }).count(), 0)

  await button('Goals').click()
  await title('Savings Goals')
  await shot('goals')
  await button('Pause savings illustration').click()
  await button('Resume savings illustration').click()
  await button('More').click()
  await page.getByRole('dialog').waitFor()
  const rows = await page.locator('.more-options .action-row').evaluateAll(buttons => buttons.map(button => ({
    top: button.getBoundingClientRect().top,
    left: button.getBoundingClientRect().left,
    radius: getComputedStyle(button).borderTopLeftRadius,
  })))
  assert.equal(rows.length, 4)
  assert.ok(rows.every((row, index) => row.left === rows[0].left &&
    parseFloat(row.radius) > 10 && (!index || row.top > rows[index - 1].top)))
  await shot('more')
  await button('Reports').click()
  await title('Reports')
  await shot('reports')
  assert.equal(await page.locator('.donut-slice[stroke-linecap="round"]').count(), 4)
  assert.equal(new Set(await page.locator('.donut-slice').evaluateAll(arcs => arcs.map(arc => arc.getAttribute('stroke')))).size, 4)
  const reportYear = page.getByRole('combobox', {name:'Report year'})
  const monthMenu = page.getByRole('combobox', {name:'Report month'})
  const chartBeforeMenu = await page.locator('.donut-center').boundingBox()
  const yearBeforeMenu = await reportYear.boundingBox()
  await monthMenu.click()
  await page.locator('.choice-list:popover-open').waitFor()
  assert.deepEqual(await reportYear.boundingBox(), yearBeforeMenu)
  assert.deepEqual(await page.locator('.donut-center').boundingBox(), chartBeforeMenu)
  await page.getByRole('option', {name:'October',exact:true}).click()
  assert.match(await page.locator('.donut-center').innerText(), /16,200/)

  await button('More').click()
  await button('Settings').click()
  await title('Settings')
  await shot('settings')
  await button('Accessibility').click()
  await title('Accessibility')
  await shot('accessibility')
  await page.getByRole('switch', { name: /High contrast/ }).click()
  await confirmChange(page)
  assert.equal(await page.locator('.phone').getAttribute('data-contrast'), 'high')
  await page.getByRole('switch', { name: /High contrast/ }).click()
  await confirmChange(page)
  await button('Go back').click()
  await button('Help & information').click()
  await title('Help & information')
  await page.getByText('How balances work', { exact: true }).click()
  await page.getByText(/Available balance is recorded income/).waitFor()
  await button('Contact support').click()
  // The inline support composer keeps the message in this mockup.
  await page.getByRole('textbox').last().fill('A demo support request')
  await page.getByRole('button', { name: /save message|send message|save request/i }).click()
  await confirmChange(page)
  await page.getByText('A demo support request', {exact:true}).waitFor()
  await button('Go back').click()
  await button('Home').click()
  await button('Add Expense').click()
  await title('Add Expense')
  await shot('expense')
  await page.getByRole('textbox', { name: /Amount/ }).fill('350')
  await page.getByRole('textbox', { name: 'Note (optional)' }).fill('Campus lunch')
  await button('Save expense').click()
  await confirmChange(page)
  await title('Expense saved')
  await shot('success')
  await button('Done').click()
  await title('Rs. 24,650')
  await button('Record with voice').click()
  await title('Voice Entry')
  await button('Stop & review').click()
  await title('Review Voice Entry')
  await shot('review')
  await button('Use Rs. 350').click()
  await button('Save expense').click()
  await confirmChange(page)
  await title('Expense saved')
  await button('View transaction').click()
  await title('Transaction')
  assert.match(await page.locator('.detail-money').innerText(), /350/)
  await page.reload()
  await launch(page)
  await title('Track spending')
  await button('Skip for now').click()
  await title('Rs. 24,300')
  await button('Replay PaisaPlan onboarding').click()
  await title('Track spending')
  await button('Skip for now').click()
  await title('Rs. 24,300')
  const dock = page.getByRole('navigation', { name: 'PaisaPlan navigation' })
  const dockBounds = await dock.boundingBox()
  const dragY = dockBounds.y + dockBounds.height / 2
  await page.mouse.move(dockBounds.x + dockBounds.width * .1, dragY)
  await page.mouse.down()
  await page.mouse.move(dockBounds.x + dockBounds.width * .5, dragY, { steps: 8 })
  assert.equal(await dock.getAttribute('data-dragging'), 'true')
  await page.mouse.up()
  await title('Budgets')
  assert.equal(await button('Budgets').getAttribute('aria-current'), 'page')

  const small = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  await small.goto(url)
  await launch(small)
  await small.getByRole('button', { name: 'Skip for now' }).click()
  const fit = await small.evaluate(() => {
    const rect = document.querySelector('.phone').getBoundingClientRect()
    return {
      centered: Math.abs(rect.left - (innerWidth - rect.right)) < 1,
      visible: rect.top >= 0 && rect.bottom <= innerHeight,
      noPageOverflow: document.body.scrollWidth === innerWidth,
      scrollbarStyle: getComputedStyle(document.querySelector('.phone-scroll')).scrollbarWidth,
    }
  })
  assert.deepEqual(fit, { centered: true, visible: true, noPageOverflow: true, scrollbarStyle: 'none' })
  await small.screenshot({ path: '.qa-artifacts/current-mobile.png' })
  await checkPreviewFit(browser, url)
  const motion = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  await motion.goto(url)
  await launch(motion)
  const intro = motion.locator('.wallet-splash')
  await intro.waitFor()
  const wallet = intro.locator('.wallet-intro-logo')
  await wallet.evaluate(image => image.decode())
  assert.equal(await wallet.getAttribute('src'), await motion.locator('.preview-brand img').getAttribute('src'))
  assert.equal(await intro.locator('svg, .wallet-color-meter').count(), 0)
  const deposit = await intro.evaluate(el => {
    const moving = el.querySelector('.wallet-motion')
    const note = el.querySelector('.wallet-note')
    const pocket = el.querySelector('.wallet-pocket-front')
    const edge = el.querySelector('.wallet-edge-sweep')
    const animations = [moving, note, pocket, edge].map(item => item.getAnimations()[0])
    const seek = time => animations.forEach(animation => { animation.pause(); animation.currentTime = time })
    seek(885)
    const start = new DOMMatrix(getComputedStyle(note).transform).f
    const startMask = getComputedStyle(edge).maskPosition
    seek(1480)
    const inserted = new DOMMatrix(getComputedStyle(note).transform).f
    const trace = getComputedStyle(edge).maskPosition
    const visor = getComputedStyle(pocket)
    const occlusion = visor.visibility === 'visible' && visor.clipPath.startsWith('polygon(') &&
      Number(visor.zIndex) > Number(getComputedStyle(note).zIndex)
    seek(1910)
    const stored = getComputedStyle(note).opacity === '0'
    return { start, inserted, occlusion, stored, startMask, trace }
  })
  assert.ok(deposit.inserted > deposit.start + 50)
  assert.ok(deposit.occlusion && deposit.stored)
  assert.notEqual(deposit.startMask, deposit.trace)
  for (const [name, time] of [['note-arrival', 885], ['note-entering', 1460]]) {
    await intro.evaluate((el, time) => {
      for (const item of el.querySelectorAll('.wallet-motion, .wallet-note, .wallet-pocket-front, .wallet-edge-sweep')) {
        item.getAnimations()[0].currentTime = time
      }
    }, time)
    await motion.locator('.phone').screenshot({ path: '.qa-artifacts/current-wallet-' + name + '.png' })
  }
  await intro.evaluate(el => {
    for (const item of el.querySelectorAll('.wallet-motion, .wallet-note, .wallet-pocket-front, .wallet-edge-sweep')) {
      item.getAnimations()[0].currentTime = 2410
    }
  })
  const walletBounds = await wallet.boundingBox()
  const nameBounds = await intro.getByRole('heading', { name: 'PaisaPlan', exact: true }).boundingBox()
  assert.ok(nameBounds.y >= walletBounds.y + walletBounds.height + 10)
  await motion.locator('.phone').screenshot({ path: '.qa-artifacts/current-original-wallet.png', animations: 'disabled' })
  await motion.getByRole('button', { name: 'Skip intro' }).click()
  const inMotion = motion.locator('.onboarding-art')
  assert.equal(await inMotion.evaluate(el => getComputedStyle(el).animationName), 'onboarding-art-in')
  const receiptMotion = await inMotion.evaluate(el => getComputedStyle(el).getPropertyValue('--art-in'))
  await motion.getByRole('button', { name: 'Continue', exact: true }).click()
  assert.notEqual(await inMotion.evaluate(el => getComputedStyle(el).getPropertyValue('--art-in')), receiptMotion)
  await motion.getByRole('button', { name: 'Skip for now', exact: true }).click()
  const dockFilter = await motion.locator('.tab-dock').evaluate(el => getComputedStyle(el).backdropFilter)
  assert.match(dockFilter, /blur/)
  assert.equal(await motion.locator('.home-quick-actions .voice-indicator').count(), 0)
  const fill = motion.locator('.progress > span').first()
  const hasMotion = await fill.evaluate(async el => {
    const animation = el.getAnimations().find(item => item.animationName === 'draw-progress')
    if (!animation) return false
    animation.pause()
    animation.currentTime = 1
    const start = new DOMMatrix(getComputedStyle(el).transform).a
    animation.currentTime = 350
    const middle = new DOMMatrix(getComputedStyle(el).transform).a
    animation.play()
    return middle > start + .35
  })
  assert.equal(hasMotion, true)
  await motion.getByRole('button', { name: 'Goals', exact: true }).click()
  assert.equal(await motion.locator('.scene').evaluate(el => getComputedStyle(el).animationName), 'screen-tab')
  await motion.getByRole('button', { name: 'Create goal', exact: true }).click()
  assert.equal(await motion.locator('.scene').evaluate(el => getComputedStyle(el).animationName), 'screen-forward')
  await motion.getByRole('button', { name: 'Go back', exact: true }).click()
  assert.equal(await motion.locator('.scene').evaluate(el => getComputedStyle(el).animationName), 'screen-back')
  const coin = motion.locator('.savings-coins i').first()
  assert.equal(await coin.evaluate(async el => {
    const animation = el.getAnimations().find(item => item.animationName === 'coin-fall')
    if (!animation) return false
    animation.pause()
    animation.currentTime = 432
    const top = new DOMMatrix(getComputedStyle(el).transform).f
    animation.currentTime = 1056
    const bottom = new DOMMatrix(getComputedStyle(el).transform).f
    animation.play()
    return bottom - top > 14
  }), true)
  await motion.locator('.phone').screenshot({ path: '.qa-artifacts/current-goals-motion.png' })
  await checkSheetAndHelpMotion(motion)
  await motion.close()
  await checkComparison(browser, url)
  assert.deepEqual(errors, [])
  console.log('Passed original artwork and branding, wallet intro phases, device comparison, animated menus, filter drag, camera clearance, reports, goals, support, and expense persistence.')
} finally { await browser.close() }









async function checkPreviewFit(browser, url) {
  const desktop = await browser.newPage({ viewport: { width: 1279, height: 597 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' })
  const button = name => desktop.getByRole('button', { name, exact: true })
  try {
    await desktop.goto(url)
    await launch(desktop)
    await button('Skip for now').click()
    await button('More').click()
    await button('Settings').click()
    await button('Accessibility').click()
    await desktop.getByRole('switch', { name: /Larger text/ }).click()
    await confirmChange(desktop)
    await desktop.locator('.phone[data-large="true"]').waitFor()
    await button('Go back').click()
    await button('Home').click()

    for (const [width, height, device] of [[1279, 597, 'iPhone'], [393, 718, 'iPhone Compact'], [320, 640, 'Tablet']]) {
      await desktop.setViewportSize({ width, height })
      await desktop.getByRole('combobox', { name: 'Device for mockup 1' }).click()
      await desktop.getByRole('option', { name: new RegExp('^' + device + ' (Standard|Small|Portrait)') }).click()
      await desktop.waitForFunction(() => {
        const preview = document.querySelector('.preview-canvas')
        const unit = preview.querySelector('.preview-unit').getBoundingClientRect()
        const canvas = preview.getBoundingClientRect()
        return unit.top >= canvas.top && unit.bottom <= canvas.bottom &&
          Math.abs((unit.left + unit.right) / 2 - (canvas.left + canvas.right) / 2) < 1 &&
          preview.scrollHeight <= preview.clientHeight && preview.scrollWidth <= preview.clientWidth
      })
      const actions = await desktop.locator('.home-quick-actions > .btn').evaluateAll(buttons => buttons.map(button => {
        const text = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
        const range = document.createRange()
        range.selectNodeContents(text)
        const rect = button.getBoundingClientRect()
        const label = range.getBoundingClientRect()
        return {
          lines: range.getClientRects().length,
          inside: label.left >= rect.left && label.right <= rect.right,
          top: rect.top,
          height: rect.height,
          fontSize: parseFloat(getComputedStyle(button).fontSize),
          unscaledHeight: button.offsetHeight,
        }
      }))
      assert.ok(actions.every(action => action.lines === 1 && action.inside && action.fontSize > 14 && action.unscaledHeight >= 44))
      assert.equal(actions[0].top, actions[1].top)
      assert.equal(actions[0].height, actions[1].height)
    }
    await desktop.screenshot({ path: '.qa-artifacts/clean-large-text-tablet.png' })
  } finally {
    await desktop.close()
  }
}

async function checkComparison(browser, url) {
  const review = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  review.setDefaultTimeout(6500)
  const errors = []
  review.on('pageerror', error => errors.push(error.message))
  await review.goto(url)
  const first = review.locator('.preview-unit').first()
  await launch(first)
  await first.getByRole('button', { name: 'Skip for now' }).click()
  await first.getByRole('button', { name: 'History', exact: true }).click()
  await review.getByRole('button', { name: 'Add mockup' }).click()
  const second = review.locator('.preview-unit').nth(1)
  await launch(second)
  await second.locator('.wallet-splash').waitFor()
  await second.getByRole('button', { name: 'Skip for now' }).click()
  await second.getByRole('heading', { name: 'Rs. 25,000', exact: true }).waitFor()
  const device = second.getByRole('combobox', { name: 'Device for mockup 2' })
  await device.click()
  await second.getByRole('option', { name: /Samsung Galaxy/ }).click()
  assert.equal(await second.getAttribute('data-frame'), 'galaxy')
  await second.getByRole('button', { name: 'Budgets', exact: true }).click()
  await second.getByRole('heading', { name: 'Budgets', exact: true }).waitFor()
  await first.getByRole('button', { name: 'Filter transactions', exact: true }).click()
  const filters = first.getByRole('dialog', { name: 'Filter transactions' })
  const group = filters.getByRole('group', { name: 'Transaction type' })
  const bounds = await group.boundingBox()
  const y = bounds.y + bounds.height / 2
  await review.mouse.move(bounds.x + bounds.width * .15, y)
  await review.mouse.down()
  await review.mouse.move(bounds.x + bounds.width * .85, y, { steps: 9 })
  assert.equal(await group.getAttribute('data-dragging'), 'true')
  await review.mouse.up()
  assert.equal(await group.getByRole('button', { name: 'Income', exact: true }).getAttribute('aria-pressed'), 'true')
  assert.equal(await second.getByRole('dialog').count(), 0)
  assert.equal(await second.locator('.device-body').getAttribute('inert'), null)

  const month = filters.getByRole('combobox', { name: 'Month', exact: true })
  await month.focus()
  await review.keyboard.press('ArrowDown')
  await review.keyboard.press('End')
  await review.keyboard.press('Escape')
  assert.equal(await month.getAttribute('aria-expanded'), 'false')
  await filters.getByRole('button', { name: 'Apply filters' }).click()
  assert.equal(await first.getByText('Bus fare', { exact: true }).count(), 0)
  await first.getByRole('button', { name: 'Home', exact: true }).click()
  await first.getByRole('button', { name: 'Add Expense', exact: true }).click()
  await first.getByRole('textbox', { name: /Amount/ }).fill('350')
  await first.getByRole('button', { name: 'Save expense', exact: true }).click()
  await confirmChange(first)
  await first.getByRole('button', { name: 'Done', exact: true }).click()
  await first.getByRole('heading', { name: 'Rs. 24,650', exact: true }).waitFor()
  await second.getByText('Rs. 5,600 of Rs. 6,000', { exact: true }).waitFor()
  await review.getByRole('button', { name: 'Add mockup' }).click()
  const third = review.locator('.preview-unit').nth(2)
  await launch(third)
  await third.locator('.wallet-splash').waitFor()
  await third.getByRole('button', { name: 'Skip for now' }).click()
  await third.getByRole('combobox', { name: 'Device for mockup 3' }).click()
  await third.getByRole('option', { name: /Tablet/ }).click()
  await third.getByRole('heading', { name: 'Rs. 24,650', exact: true }).waitFor()
  assert.ok(await third.locator('.phone').evaluate(el => el.getBoundingClientRect().width) >
    await first.locator('.phone').evaluate(el => el.getBoundingClientRect().width))
  await review.screenshot({ path: '.qa-artifacts/device-comparison.png', animations: 'disabled' })
  await review.getByRole('button', { name: 'Remove mockup 2' }).click()
  assert.equal(await review.locator('.preview-unit').count(), 2)
  assert.deepEqual(errors, [])
  await review.close()
}











async function checkToastDismiss(page) {
  const toast = page.locator('.toast')
  const dismiss = toast.getByRole('button', { name: 'Dismiss message' })
  await dismiss.hover()
  await page.waitForFunction(() => {
    const button = document.querySelector('.toast .icon-btn')
    return button && getComputedStyle(button).backgroundColor === 'rgb(44, 55, 59)'
  }, null, { timeout: 2000 })
  await page.keyboard.press('Tab')
  await dismiss.focus()
  const focus = await dismiss.evaluate(button => {
    const style = getComputedStyle(button)
    return { visible: button.matches(':focus-visible'), color: style.outlineColor, width: style.outlineWidth }
  })
  assert.deepEqual(focus, { visible: true, color: 'rgb(176, 234, 193)', width: '2px' })
  await page.keyboard.press('Enter')
  await toast.waitFor({ state: 'hidden' })
}





async function checkSheetAndHelpMotion(page) {
  const action = name => page.getByRole('button', { name, exact: true })
  await action('More').click()
  const more = page.getByRole('dialog', { name: 'Plan beyond today' })
  await checkSheetEntrance(more)
  await action('Close dialog').click()
  await checkSheetExit(more)
  assert.ok(await action('More').evaluate(el => el === document.activeElement))

  await action('History').click()
  await action('Filter transactions').click()
  const filters = page.getByRole('dialog', { name: 'Filter transactions' })
  await checkSheetEntrance(filters)
  await action('Expenses').click()
  await action('Apply filters').click()
  await checkSheetExit(filters)
  await page.getByRole('button', { name: /Filter transactions, .* active/ }).waitFor()

  await action('More').click()
  await checkSheetEntrance(more)
  await action('Settings').click()
  await checkSheetExit(more)
  await action('Help & information').click()
  const help = action('How balances work')
  const answer = page.locator('.help-topic').first().locator('.help-answer')
  assert.equal(await help.getAttribute('aria-expanded'), 'false')
  await help.focus()
  await page.keyboard.press('Enter')
  assert.equal(await help.getAttribute('aria-expanded'), 'true')
  await sampleAnswerMotion(answer, true)
  await page.locator('.phone').screenshot({ path: '.qa-artifacts/current-help-expanded.png', animations: 'disabled' })
  await page.keyboard.press('Space')
  assert.equal(await help.getAttribute('aria-expanded'), 'false')
  await sampleAnswerMotion(answer, false)
}

async function checkSheetEntrance(dialog) {
  await dialog.waitFor({ state: 'attached' })
  const motion = await dialog.evaluate(panel => {
    const scrim = panel.parentElement.querySelector('.sheet-scrim')
    const slide = panel.getAnimations().find(animation => animation.effect.getTiming().duration === 380)
    const fade = scrim.getAnimations().find(animation => animation.effect.getTiming().duration === 270)
    if (!slide || !fade) return null
    slide.pause()
    fade.pause()
    slide.currentTime = 25
    fade.currentTime = 25
    const start = new DOMMatrix(getComputedStyle(panel).transform).f
    const faint = Number(getComputedStyle(scrim).opacity)
    slide.currentTime = 155
    fade.currentTime = 155
    const middle = new DOMMatrix(getComputedStyle(panel).transform).f
    const dimmed = Number(getComputedStyle(scrim).opacity)
    slide.finish()
    fade.finish()
    return { start, middle, faint, dimmed }
  })
  assert.ok(motion && motion.start > motion.middle && motion.middle > 0)
  assert.ok(motion.faint < motion.dimmed && motion.dimmed < 1)
}

async function checkSheetExit(dialog) {
  const exit = await dialog.evaluate(panel => {
    const scrim = panel.parentElement.querySelector('.sheet-scrim')
    const slide = panel.getAnimations().find(animation => animation.effect.getTiming().duration === 280)
    const fade = scrim.getAnimations().find(animation => animation.effect.getTiming().duration === 250)
    if (!slide || !fade) return null
    slide.pause()
    fade.pause()
    slide.currentTime = 25
    fade.currentTime = 25
    const start = new DOMMatrix(getComputedStyle(panel).transform).f
    const dimmed = Number(getComputedStyle(scrim).opacity)
    slide.currentTime = 170
    fade.currentTime = 160
    const later = new DOMMatrix(getComputedStyle(panel).transform).f
    const faint = Number(getComputedStyle(scrim).opacity)
    slide.finish()
    fade.finish()
    return { start, later, faint, dimmed }
  })
  assert.ok(exit && exit.later > exit.start && exit.dimmed > exit.faint)
  await dialog.waitFor({ state: 'hidden' })
}

async function sampleAnswerMotion(answer, opening) {
  const sample = await answer.evaluate((panel, opening) => {
    const icon = panel.parentElement.querySelector('.help-question .icon')
    const grid = panel.getAnimations().find(animation => animation.transitionProperty === 'grid-template-rows')
    const rotation = icon.getAnimations().find(animation => animation.transitionProperty === 'transform')
    if (!grid || !rotation) return null
    grid.pause()
    rotation.pause()
    grid.currentTime = 10
    rotation.currentTime = 10
    const before = panel.getBoundingClientRect().height
    const beforeRotation = new DOMMatrix(getComputedStyle(icon).transform).b
    grid.currentTime = 200
    rotation.currentTime = 200
    const after = panel.getBoundingClientRect().height
    const afterRotation = new DOMMatrix(getComputedStyle(icon).transform).b
    grid.finish()
    rotation.finish()
    return opening ? after > before && afterRotation > beforeRotation : after < before && afterRotation < beforeRotation
  }, opening)
  assert.equal(sample, true)
}
