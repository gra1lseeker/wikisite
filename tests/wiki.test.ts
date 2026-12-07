import { describe, expect, it } from 'vitest'
import { articlePath, linkTarget, parseArticle, searchArticles, TEMPLATE } from '../src/wiki'
import { seedArticles } from '../src/content/index'
import { buildGraph, layoutGraph } from '../src/knowledgeGraph'

describe('Markdown articles', () => {
  it('parses all seed articles and resolves their links', () => {
    const slugs = new Set(seedArticles.map(article => article.slug))
    expect(seedArticles).toHaveLength(12)
    expect(slugs.size).toBe(12)
    for (const article of seedArticles) for (const target of article.targets) expect(slugs.has(target)).toBe(true)
  })

  it('splits the template into independently rendered reading blocks', () => {
    const article = parseArticle(TEMPLATE)
    expect(article.parts).toHaveLength(2)
    expect(article.parts[0].quiz?.answer).toBe(1)
    expect(article.parts[1].markdown).toContain('Продолжение')
    expect(article.targets).toEqual(['lqr-basics'])
  })

  it('uses the file name as a persistent slug for a plain Markdown import', () => {
    const imported = parseArticle('\uFEFF# Заголовок\r\n\r\nПример.', 'Краткая заметка')
    expect(imported.slug).toBe('краткая-заметка')
    expect(parseArticle(imported.raw).slug).toBe(imported.slug)
    expect(imported.parts[0].markdown).toBe('Пример.')
  })

  it('finds wiki and Markdown links, ignores code and deduplicates targets', () => {
    const input = [
      '# Тест', '',
      '[[tree|Дерево]] и [ссылка](./tree.md). [Якорь](/articles/lqr-basics#notes).',
      '`[[inline]]`', '',
      '```text', '[[ignored]]', '```',
    ].join('\n')
    expect(parseArticle(input).targets).toEqual(['tree', 'lqr-basics'])
    expect(linkTarget(articlePath('дерево'))).toBe('дерево')
    expect(linkTarget('#/articles/%gg')).toBeUndefined()
    expect(linkTarget('https://example.com/tree.md')).toBeUndefined()
  })

  it('rejects invalid date, metadata and malformed quizzes', () => {
    expect(() => parseArticle(TEMPLATE.replace('draft: false', 'date: 2026-02-31'))).toThrow('дату')
    expect(() => parseArticle(TEMPLATE.replace('draft: false', 'tags: []'))).toThrow()
    expect(() => parseArticle(TEMPLATE.replace('answer: 1', 'answer: 9'))).toThrow('quiz')
  })

  it('combines full-text, case-insensitive tag and section searches', () => {
    expect(searchArticles(seedArticles, 'квАдРатИчНый регулятор', 'lqr', 'Робототехника').map(article => article.slug)).toContain('lqr-basics')
    expect(searchArticles(seedArticles, 'ничего-не-найдётся', '', '')).toEqual([])
    expect(searchArticles(seedArticles, '', 'lqr', 'Математика')).toEqual([])
  })
})

describe('Knowledge graph', () => {
  it('adds article and tag edges to existing targets and supports filtering', () => {
    const article = parseArticle(TEMPLATE.replace('[[lqr-basics|Основы LQR]]', '[[lqr-basics]] и [[отсутствует]]'))
    const graph = buildGraph([article, ...seedArticles], true)
    expect(graph.edges).toContainEqual({ source: 'new-article', target: 'lqr-basics', kind: 'wiki' })
    expect(graph.edges).toContainEqual({ source: 'new-article', target: 'tag:cpp', kind: 'tag' })
    expect(graph.edges.some(edge => edge.target === 'отсутствует')).toBe(false)
    expect(buildGraph(seedArticles, false).nodes.every(node => !node.tag)).toBe(true)
  })

  it('lays out disconnected articles with finite coordinates', () => {
    const isolated = parseArticle('# Новая статья\n\nТекст')
    const result = layoutGraph([...seedArticles, isolated], true)
    expect(result.placed.get(isolated.slug)).toBeDefined()
    expect(result.nodes.every(node => Number.isFinite(node.x) && Number.isFinite(node.y))).toBe(true)
  })
})
