import { ArrowUpRight, BookOpen, Braces, ChevronRight, Clock3, Code2, Compass, Cpu, Hash, Network, Search, Sigma, TerminalSquare, X } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { articleFilters, articlePath, categories, searchArticles } from '../wiki'
import type { Article, Category } from '../wiki'

export const categoryIcons = {
  Робототехника: Cpu,
  Программирование: Code2,
  Алгоритмы: Network,
  Инструменты: TerminalSquare,
  Математика: Sigma,
}

export const categoryColors: Record<Category, string> = {
  Робототехника: 'mint',
  Программирование: 'blue',
  Алгоритмы: 'violet',
  Инструменты: 'amber',
  Математика: 'pink',
}

export function CategoryIcon({ category }: { category: Category }) {
  const Icon = categoryIcons[category]
  return <span className={'category-icon ' + categoryColors[category]}><Icon aria-hidden="true" size={20} strokeWidth={1.7} /></span>
}

function HeroGraph() {
  const points = [
    [194, 118, 9], [91, 73, 4], [85, 143, 6], [139, 173, 4], [239, 51, 6], [288, 78, 4],
    [305, 146, 6], [263, 189, 4], [181, 50, 3], [342, 115, 3], [58, 103, 3], [207, 204, 3],
  ]
  const edges = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 11], [1, 2], [1, 10], [2, 10], [2, 3], [4, 5], [4, 8], [5, 6], [5, 9], [6, 9], [6, 7], [7, 11], [3, 11]]
  return <svg className="hero-graph" viewBox="0 0 402 244" aria-hidden="true">
    <circle cx="194" cy="118" r="95" className="orbit" />
    <circle cx="194" cy="118" r="67" className="orbit" />
    <path d="M194 15v214M72 118h244" className="axis" />
    {edges.map(([a, b]) => <line key={a + '-' + b} x1={points[a][0]} y1={points[a][1]} x2={points[b][0]} y2={points[b][1]} />)}
    {points.map(([x, y, radius], index) => <circle key={x} cx={x} cy={y} r={radius} className={'point p' + index} />)}
    <circle cx="194" cy="118" r="16" className="node-halo" />
    <text x="202" y="106">LQR</text><text x="54" y="163">C++</text><text x="239" y="36">iLQR</text>
    <text x="275" y="169">Матрицы</text>
  </svg>
}

export function Hero() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  return <section className="hero-panel">
    <div className="hero-copy">
      <div className="eyebrow hero-label"><BookOpen size={15} /> Учебная вики</div>
      <h1>Учебник с <br className="hero-break" />самопроверкой<span>.</span></h1>
      <p>Программирование, робототехника и математика. Читайте статьи, разбирайте код и проверяйте себя по ходу чтения.</p>
      <form className="hero-search" role="search" onSubmit={(event) => {
        event.preventDefault()
        navigate('/articles?' + new URLSearchParams({ q }))
      }}>
        <Search size={17} aria-hidden="true" />
        <input className="input" type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Найти статью, тег, тему…" aria-label="Поиск по вики" />
        <button className="btn btn-primary" type="submit">Найти</button>
      </form>
    </div>
    <Link to="/graph" className="hero-visual">
      <HeroGraph />
      <span className="hero-action"><Network size={16} /> Граф знаний <ArrowUpRight size={16} /></span>
    </Link>
  </section>
}

export function Highlighter({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase().replace(/ё/g, 'е')
  if (!q) return <>{text}</>
  const lower = text.toLowerCase().replace(/ё/g, 'е')
  const parts: ReactNode[] = []
  let index = 0
  let key = 0
  while (index < text.length) {
    const at = lower.indexOf(q, index)
    if (at === -1) {
      if (index < text.length) parts.push(text.slice(index))
      break
    }
    if (at > index) parts.push(text.slice(index, at))
    parts.push(<mark className="search-hit" key={key++}>{text.slice(at, at + q.length)}</mark>)
    index = at + q.length
  }
  return <>{parts}</>
}

export function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="article-card panel">
      <div className="article-card-top">
        <CategoryIcon category={article.category} />
        <span className="article-kind">{article.category}</span>
        <span className="read-time"><Clock3 size={14} aria-hidden="true" /> {article.minutes} мин</span>
      </div>
      <h3><Link to={articlePath(article.slug)} className="article-card-title">{article.title}<ArrowUpRight size={17} aria-hidden="true" /></Link></h3>
      <p>{article.summary}</p>
      <div className="article-card-tags">
        {article.tags.map(tag => <Link className="tag" key={tag} to={articleFilters('tag', tag)}>#{tag}</Link>)}
        {article.parts.some(part => part.quiz) && <span className="quick-quiz" title="Статья с самопроверкой"><Braces size={16} aria-hidden="true" /><span className="visually-hidden">С самопроверкой</span></span>}
      </div>
    </article>
  )
}

export default function Catalog({ articles }: { articles: Article[] }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const query = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const tag = params.get('tag') ?? ''
  const filtered = searchArticles(articles, query, tag, category)
  const counts = new Map<string, number>()
  for (const article of articles) for (const articleTag of article.tags) counts.set(articleTag, (counts.get(articleTag) ?? 0) + 1)
  const topTags = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru')).slice(0, 12).map(([name]) => name)
  const hasFilters = !!(query || category || tag)

  function setFilter(key: 'q' | 'category' | 'tag', value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
  }

  return <>
    <Hero />
    <div className="catalog-layout">
      <aside className="catalog-sidebar" aria-label="Фильтры каталога">
        <nav className="panel sidebar-panel" aria-label="Разделы каталога">
          <h2 className="eyebrow"><Compass size={16} /> Разделы</h2>
          <button className={'sidebar-item' + (!category ? ' picked' : '')} aria-pressed={!category} onClick={() => setFilter('category', '')}>
            <BookOpen size={17} /> Все статьи <span>{articles.length}</span>
          </button>
          {categories.map(item => {
            const Icon = categoryIcons[item]
            return <button key={item} className={'sidebar-item' + (category === item ? ' picked' : '')} aria-pressed={category === item} onClick={() => setFilter('category', item)}>
              <Icon size={17} /> {item} <span>{articles.filter(article => article.category === item).length}</span>
            </button>
          })}
        </nav>
        <section className="panel sidebar-panel tag-panel">
          <h2 className="eyebrow"><Hash size={16} /> Теги</h2>
          <div className="chip-list">{topTags.map(item => <button key={item} className={'tag' + (tag === item ? ' active-tag' : '')}
            aria-pressed={tag === item} onClick={() => setFilter('tag', tag === item ? '' : item)}>#{item}</button>)}</div>
        </section>
      </aside>

      <section className="catalog-content" aria-labelledby="catalog-heading">
        <div className="catalog-heading">
          <div className="title-with-count"><h2 id="catalog-heading">Каталог статей</h2><span className="count-chip" aria-label={'Найдено: ' + filtered.length}>{filtered.length}</span></div>
          <form className="search-box" role="search" onSubmit={(event) => {
            event.preventDefault()
            navigate('/articles?' + new URLSearchParams({ q: query }))
          }}>
            <Search size={18} aria-hidden="true" />
            <label htmlFor="catalog-search" className="visually-hidden">Поиск по статьям</label>
            <input id="catalog-search" type="search" value={query} onChange={(event) => setFilter('q', event.target.value)} placeholder="Поиск по статьям, тексту, тегам…" />
            {query && <button className="icon-btn" type="button" aria-label="Очистить запрос" onClick={() => setFilter('q', '')}><X size={16} /></button>}
          </form>
        </div>
        <div className="mobile-filters">
          <label className="visually-hidden" htmlFor="category-mobile">Раздел каталога</label>
          <select className="form-select" id="category-mobile" value={category} onChange={(event) => setFilter('category', event.target.value)}>
            <option value="">Все разделы</option>
            {categories.map(item => <option key={item}>{item}</option>)}
          </select>
          <label className="visually-hidden" htmlFor="tag-mobile">Тег каталога</label>
          <select className="form-select" id="tag-mobile" value={tag} onChange={(event) => setFilter('tag', event.target.value)}>
            <option value="">Все теги</option>
            {[...counts.keys()].sort().map(item => <option key={item}>{item}</option>)}
          </select>
        </div>
        {hasFilters && <div className="selected-filters">
          <span>{[category, tag && '#' + tag].filter(Boolean).join(' · ') || 'Результаты поиска'}</span>
          <button className="text-button" type="button" onClick={() => setParams({})}><X size={14} /> Сбросить</button>
        </div>}
        {filtered.length > 0
          ? <div className="row g-3">{filtered.map(article => <div key={article.slug} className="col-12 col-sm-6 col-xl-4"><ArticleCard article={article} />
            {query && <span className="visually-hidden">{article.title} — совпадение по запросу</span>}
          </div>)}</div>
          : <div className="panel empty-state"><Search size={26} /><h3>Статьи не найдены</h3><p>Попробуйте другой запрос или сбросьте фильтры.</p></div>}
      </section>
    </div>
  </>
}

export function ArticleLinks({ articles }: { articles: Article[] }) {
  return <ul className="article-links">
    {articles.map(article => <li key={article.slug}><Link to={articlePath(article.slug)}>
      <BookOpen size={16} aria-hidden="true" /><span>{article.title}</span><ChevronRight size={15} aria-hidden="true" />
    </Link></li>)}
  </ul>
}
