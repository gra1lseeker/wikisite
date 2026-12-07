import type { Link, Root } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { parse as parseYaml } from 'yaml'

export const categories = ['Робототехника', 'Программирование', 'Алгоритмы', 'Инструменты', 'Математика'] as const
export type Category = typeof categories[number]
export type Quiz = { question: string; options: string[]; answer: number; explanation: string }
export type ArticlePart = { markdown: string; quiz?: Quiz }
export type Article = {
  slug: string
  title: string
  summary: string
  category: Category
  tags: string[]
  date: string
  draft: boolean
  body: string
  raw: string
  parts: ArticlePart[]
  minutes: number
  targets: string[]
}

const markdownParser = unified().use(remarkParse).use(remarkGfm).use(remarkMath)
const slugPattern = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u
const wikiPattern = /\[\[([^|\]\n]+)(?:\|([^\]\n]+))?\]\]/g

export function slugify(text: string) {
  return text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
}

export function linkTarget(url: string) {
  const match = /^(?:(?:#?\/articles\/)([^/?#]+)|(?:\.\/)?([^/:?#]+)\.md)(?:[?#].*)?$/.exec(url)
  if (!match) return undefined
  try {
    const slug = decodeURIComponent(match[1] ?? match[2]).normalize('NFC')
    return slugPattern.test(slug) ? slug : undefined
  } catch {
    return undefined
  }
}

export function remarkWikiLinks() {
  return (tree: Root) => {
    visit(tree, ['link', 'linkReference'], (node) => {
      if (node.type !== 'link') return 'skip'
      const slug = linkTarget(node.url)
      if (slug) node.url = '/articles/' + encodeURIComponent(slug)
      return 'skip'
    })
    visit(tree, 'text', (node, index, parent) => {
      if (index === undefined || !parent || parent.type === 'link' || parent.type === 'linkReference') return
      const matches = [...node.value.matchAll(wikiPattern)]
      if (!matches.length) return
      const replacements: (Link | typeof node)[] = []
      let position = 0
      for (const match of matches) {
        const slug = slugify(match[1])
        if (!slug) continue
        if (match.index > position) replacements.push({ type: 'text', value: node.value.slice(position, match.index) })
        replacements.push({
          type: 'link',
          url: '/articles/' + encodeURIComponent(slug),
          children: [{ type: 'text', value: (match[2] ?? match[1]).trim() }],
        })
        position = match.index + match[0].length
      }
      if (!replacements.length) return
      if (position < node.value.length) replacements.push({ type: 'text', value: node.value.slice(position) })
      const children = parent.children as (Link | typeof node)[]
      children.splice(index, 1, ...replacements)
      return index + replacements.length
    })
  }
}

function parseQuiz(value: string): Quiz {
  const quiz = parseYaml(value) as Partial<Quiz> | null
  if (!quiz || typeof quiz.question !== 'string' || !quiz.question.trim()
    || !Array.isArray(quiz.options) || quiz.options.length < 2
    || quiz.options.some(option => typeof option !== 'string' || !option.trim())
    || typeof quiz.answer !== 'number' || !Number.isInteger(quiz.answer)
    || quiz.answer < 1 || quiz.answer > quiz.options.length
    || typeof quiz.explanation !== 'string' || !quiz.explanation.trim()) {
    throw new Error('В блоке quiz нужны question, минимум два options, номер answer от 1 и explanation.')
  }
  return quiz as Quiz
}

export function parseArticle(raw: string, fallbackSlug = ''): Article {
  const source = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const header = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source)
  const metadata = header ? parseYaml(header[1]) : {}
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') {
    throw new Error('В начале файла ожидается YAML-блок с полями статьи.')
  }
  const body = source.slice(header?.[0].length ?? 0).trim()
  const title = typeof metadata.title === 'string' ? metadata.title.trim() : /^#\s+(.+)$/m.exec(body)?.[1]?.trim()
  const slugSource = metadata.slug ?? (fallbackSlug || title)
  const slug = typeof slugSource === 'string' ? slugify(slugSource) : ''
  if (!title || !slug || !body) throw new Error('Добавьте заголовок, читаемый адрес статьи и текст.')
  const category = metadata.category ?? 'Программирование'
  if (!categories.includes(category)) throw new Error('Выберите категорию из списка в шаблоне.')
  const date = metadata.date ?? ''
  if (typeof date !== 'string' || (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date))) {
    throw new Error('Введите дату в формате ГГГГ-ММ-ДД.')
  }
  const rawTags = metadata.tags ?? []
  if (!Array.isArray(rawTags) || rawTags.some(tag => typeof tag !== 'string')) {
    throw new Error('Поле tags должно быть списком строк.')
  }
  if (metadata.draft !== undefined && typeof metadata.draft !== 'boolean') {
    throw new Error('Для draft допустимы значения true и false.')
  }
  const tags = [...new Set(rawTags.map(tag => tag.trim().replace(/^#/, '').toLowerCase()).filter(Boolean))]
  const articleBody = body.replace(/^#\s+[^\n]+\n?\n?/, '').trim()
  if (!articleBody) throw new Error('Добавьте текст после заголовка.')

  const ast = markdownParser.parse(articleBody)
  const parts: ArticlePart[] = []
  let offset = 0
  for (const node of ast.children) {
    if (node.type !== 'code' || node.lang !== 'quiz' || !node.position) continue
    const quiz = parseQuiz(node.value)
    parts.push({ markdown: articleBody.slice(offset, node.position.start.offset).trim(), quiz })
    offset = node.position.end.offset ?? offset
  }
  const tail = articleBody.slice(offset).trim()
  if (tail) parts.push({ markdown: tail })

  const targets = new Set<string>()
  for (const part of parts) {
    const partAst = markdownParser.parse(part.markdown)
    remarkWikiLinks()(partAst)
    visit(partAst, ['link', 'definition'], node => {
      if (node.type !== 'link' && node.type !== 'definition') return
      const target = linkTarget(node.url)
      if (target && target !== slug) targets.add(target)
    })
  }
  const summary = typeof metadata.summary === 'string' ? metadata.summary.trim() : ''
  const canonicalSource = metadata.slug === undefined
    ? '---\nslug: ' + JSON.stringify(slug) + '\n' + (header ? source.slice(source.indexOf('\n') + 1) : '---\n\n' + source)
    : source
  return {
    slug, title, summary, category, tags, date, draft: metadata.draft === true, raw: canonicalSource,
    body: articleBody, parts, targets: [...targets],
    minutes: Math.max(1, Math.ceil(articleBody.split(/\s+/).length / 170)),
  }
}

export function searchArticles(articles: Article[], query: string, tag: string, category: string) {
  const words = query.toLowerCase().replace(/ё/g, 'е').trim().split(/\s+/).filter(Boolean)
  return articles.filter(article => {
    if ((tag && !article.tags.includes(tag)) || (category && article.category !== category)) return false
    const source = [article.title, article.summary, article.category, article.tags.join(' '), article.body].join(' ').toLowerCase().replace(/ё/g, 'е')
    return words.every(word => source.includes(word.replace(/^#/, '')))
  })
}

export function articlePath(slug: string) {
  return '/articles/' + encodeURIComponent(slug)
}

export function articleFilters(key: 'tag' | 'category', value: string) {
  return '/articles?' + new URLSearchParams({ [key]: value })
}

export const TEMPLATE = `---
title: "Название статьи"
slug: "new-article"
summary: "Что читатель узнает из статьи"
category: "Программирование"
tags: ["cpp"]
draft: false
---

## Введение

Коротко сформулируйте задачу. Связанный материал: [[lqr-basics|Основы LQR]].

\`\`\`quiz
question: "Как ссылка на статью записывается в этом формате?"
options:
  - "Двойные квадратные скобки"
  - "Круглые скобки"
answer: 1
explanation: "Внутри двойных скобок указывается slug связанного материала."
\`\`\`

## Продолжение

Этот раздел откроется после верного ответа.
`
