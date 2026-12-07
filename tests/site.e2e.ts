import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function openMenu(page: Page) {
  const button = page.getByRole('button', { name: 'Открыть меню' })
  if (await button.isVisible()) await button.click()
}

async function expectNoOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    rendered: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }))
  expect(widths.rendered).toBeLessThanOrEqual(widths.viewport)
}

test('catalog, search and persisted light theme', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Учебник с самопроверкой.')
  await expect(page.getByRole('article')).toHaveCount(12)
  await expectNoOverflow(page)
  const search = page.getByRole('searchbox', { name: 'Поиск по статьям' })
  await search.fill('несуществующий запрос')
  await expect(page.getByRole('heading', { name: 'Статьи не найдены' })).toBeVisible()
  await page.getByRole('button', { name: 'Сбросить' }).click()
  await search.fill('заимствование')
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('link', { name: '#rust' }).last().click()
  await expect(page).toHaveURL(/tag=rust/)
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Включить светлую тему' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light')
  await expectNoOverflow(page)
  expect(errors).toEqual([])
})

test('quiz gating and cross-links on the graph', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'LQR с нуля', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'LQR с нуля', exact: true })).toBeVisible()
  await expect(page.locator('.katex').first()).toBeVisible()
  const continuation = page.getByRole('heading', { name: 'От конечного горизонта к реализации' })
  await expect(continuation).toHaveCount(0)
  await page.getByRole('radio', { name: 'Длину горизонта' }).check()
  await page.getByRole('button', { name: 'Проверить ответ' }).click()
  await expect(page.getByText('Попробуйте ещё раз.')).toBeVisible()
  await expect(continuation).toHaveCount(0)
  await page.getByRole('radio', { name: 'Величину управляющего воздействия' }).check()
  await page.getByRole('button', { name: 'Проверить ответ' }).click()
  await expect(continuation).toBeVisible()
  await page.reload()
  await expect(continuation).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  await page.getByRole('link', { name: 'Показать в графе' }).click()
  await expect(page.getByRole('heading', { name: 'Граф знаний' })).toBeVisible()
  await expect(page.getByLabel('Узел графа')).toHaveValue('lqr-basics')
  await expect(page.getByRole('button', { name: 'LQR с нуля', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Увеличить масштаб' }).click()
  await expect(page.locator('.knowledge-graph > g')).toHaveAttribute('transform', /scale\(1\.25\)/)
  await page.getByRole('button', { name: 'Сбросить вид' }).click()
  await page.getByRole('checkbox', { name: 'Показать теги' }).uncheck()
  await expect(page.locator('.graph-tag')).toHaveCount(0)
  await page.getByLabel('Узел графа').selectOption('ilqr')
  await page.getByRole('link', { name: 'Открыть статью' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('iLQR для нелинейной динамики')
  await expectNoOverflow(page)
})

test('Markdown import, preview, export, persistence, links and drafts', async ({ page }) => {
  await page.goto('/#/admin')
  await expect(page.getByRole('heading', { name: 'Редактор Markdown' })).toBeVisible()
  const input = page.getByLabel('Исходник', { exact: true })
  await expect(input).toHaveValue(/new-article/)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Скачать чистый шаблон' }).click()
  expect((await download).suggestedFilename()).toBe('article-template.md')
  await page.locator('input[type=file]').setInputFiles({
    name: 'entry-file.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('# Импортированная статья\n\nТекст и [[lqr-basics|Основы LQR]].\n\n<script>alert(1)</script>'),
  })
  await expect(page.getByRole('heading', { name: 'Импортированная статья' })).toBeVisible()
  await expect(page.locator('.editor-preview script')).toHaveCount(0)
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByRole('link', { name: 'Открыть статью' }).click()
  await expect(page).toHaveURL(/articles\/entry-file/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Импортированная статья')
  await page.getByRole('link', { name: 'Основы LQR', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Импортированная статья' })).toBeVisible()
  await page.goto('/#/admin')
  await page.getByLabel('Статья для редактирования').selectOption('entry-file')
  await input.fill('---\nslug: entry-file\ndraft: true\n---\n\n# Импортированная статья\n\nЧерновик.')
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByText('Черновик сохранён в этом браузере.')).toBeVisible()
  await page.goto('/#/articles/entry-file')
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible()
  await page.goto('/#/admin')
  await page.getByLabel('Статья для редактирования').selectOption('entry-file')
  await page.getByRole('button', { name: 'Удалить статью' }).click()
  await page.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(page.getByText('Локальная статья удалена.')).toBeVisible()
  await expectNoOverflow(page)
})

test('navigation and accessibility in both themes', async ({ page }) => {
  await page.goto('/')
  const dark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(dark.violations).toEqual([])
  await page.getByRole('button', { name: 'Включить светлую тему' }).click()
  const light = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(light.violations).toEqual([])
  await openMenu(page)
  await page.getByRole('navigation', { name: 'Основное меню' }).getByRole('link', { name: 'Преподавание' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Преподавание')
  await openMenu(page)
  await page.getByRole('navigation', { name: 'Основное меню' }).getByRole('link', { name: 'Глоссарий' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Глоссарий')
  await expect(page.getByRole('heading', { name: 'DARE', exact: true })).toBeVisible()
  await expectNoOverflow(page)
})
