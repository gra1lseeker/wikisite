import '@fontsource-variable/inter'
import 'bootstrap/dist/css/bootstrap.min.css'
import './styles.css'
import { ArrowRight, ArrowUpRight, BookOpen, Braces, Code2, FileText, GraduationCap, Menu, Moon, Network, Search, Sun, X } from 'lucide-react'
import { StrictMode, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import Catalog, { CategoryIcon, Highlighter } from './components/Catalog'
import { glossary, seedArticles } from './content'
import { isStringArray, isTheme, useStorage } from './useStorage'
import { articleFilters, articlePath, parseArticle } from './wiki'
import type { Article, Category } from './wiki'

const Graph = lazy(() => import('./components/Graph'))
const Admin = lazy(() => import('./components/Admin'))
const ArticlePage = lazy(() => import('./components/ArticlePage'))

const navItems = [
  { to: '/articles', label: 'Статьи' },
  { to: '/teaching', label: 'Преподавание' },
  { to: '/glossary', label: 'Глоссарий' },
  { to: '/graph', label: 'Граф знаний', icon: Network },
]

const lessons: { title: string; category: Category; description: string; slugs: string[] }[] = [
  { title: 'Оптимальное управление', category: 'Робототехника', description: 'От дискретной модели и критерия качества до iLQR и тестируемого планировщика.', slugs: ['lqr-basics', 'ilqr', 'planner-core', 'performance-lqr'] },
  { title: 'Современное программирование', category: 'Программирование', description: 'Ограничения шаблонов, границы ответственности и правила владения данными.', slugs: ['cpp-concepts', 'compile-time-cpp', 'solid', 'rust-ownership'] },
  { title: 'Алгоритмы и рабочие инструменты', category: 'Алгоритмы', description: 'Деревья поиска, численная оптимизация, история Git и проверка изменений.', slugs: ['trees', 'numerical-optimization', 'git-history', 'gitlab-review'] },
]

function Teaching({ articles }: { articles: Article[] }) {
  const available = new Map(articles.map(article => [article.slug, article]))
  return <>
    <div className="page-intro"><div className="eyebrow"><GraduationCap size={17} /> Учебные маршруты</div><h1>Преподавание</h1>
      <p>Подборки материалов в порядке изучения. Статьи с вопросами отмечены иконкой самопроверки.</p>
    </div>
    <div className="row g-3">
      {lessons.map(lesson => <div className="col-12 col-lg-4" key={lesson.title}>
        <section className="panel lesson-card">
          <CategoryIcon category={lesson.category} />
          <h2>{lesson.title}</h2><p>{lesson.description}</p>
          <ol>{lesson.slugs.flatMap(slug => {
            const article = available.get(slug)
            return article ? [<li key={slug}><Link to={articlePath(slug)}>{article.title}
              {article.parts.some(part => part.quiz) && <Braces size={16} aria-label="Самопроверка" />}</Link></li>] : []
          })}</ol>
        </section>
      </div>)}
    </div>
  </>
}

function Glossary({ articles }: { articles: Article[] }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase().replace(/ё/g, 'е')
  const items = q ? glossary.filter(item => [item.title, item.text, item.tag].join(' ').toLowerCase().replace(/ё/g, 'е').includes(q)) : glossary
  return <>
    <div className="page-intro"><div className="eyebrow"><BookOpen size={16} /> Справочник</div><h1>Глоссарий</h1>
      <p>Краткие определения с переходами к статьям и связанным тегам.</p>
    </div>
    <div className="selected-filters glossary-search-line">
      <form className="search-box" role="search" onSubmit={(event) => event.preventDefault()} style={{ maxWidth: 360 }}>
        <Search size={18} aria-hidden="true" />
        <label htmlFor="glossary-search" className="visually-hidden">Поиск по глоссарию</label>
        <input id="glossary-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по терминам…" />
        {query && <button className="icon-btn" type="button" aria-label="Очистить запрос" onClick={() => setQuery('')}><X size={16} /></button>}
      </form>
      <span className="count-chip" aria-label={'Найдено терминов: ' + items.length}>{items.length}</span>
    </div>
    <div className="row g-3">{items.map(item => <div className="col-12 col-md-6 col-xl-4" key={item.title}>
      <section className="panel term-card">
        <h2><Highlighter text={item.title} query={query} /></h2><p><Highlighter text={item.text} query={query} /></p>
        <div className="term-actions"><Link className="tag" to={articleFilters('tag', item.tag)}>#{item.tag}</Link>
          {articles.some(article => article.slug === item.slug) && <Link className="subtle-link" to={articlePath(item.slug)}>Читать статью <ArrowUpRight size={15} /></Link>}
        </div>
      </section>
    </div>)}
      {items.length === 0 && <div className="col-12"><div className="panel empty-state"><Search size={26} /><h3>Термины не найдены</h3><p>Попробуйте другой запрос.</p></div></div>}
    </div>
  </>
}

function MissingPage() {
  return <section className="panel empty-state"><FileText size={30} /><h1>Страница не найдена</h1>
    <p>Проверьте адрес или вернитесь к каталогу.</p><Link className="btn btn-primary" to="/articles">К статьям</Link>
  </section>
}

function GlobalSearch({ articles }: { articles: Article[] }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const container = useRef<HTMLDivElement>(null)
  const trimmed = query.trim()
  const words = trimmed.toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean)
  const results = useMemo(() => {
    if (!words.length) return []
    return articles.filter(article => {
      const source = [article.title, article.summary, article.category, article.tags.join(' '), article.body].join(' ').toLowerCase().replace(/ё/g, 'е')
      return words.every(word => source.includes(word))
    }).slice(0, 6)
  }, [articles, words])

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function go(slug: string) {
    setOpen(false)
    setQuery('')
    navigate(articlePath(slug))
  }

  return <div className="global-search" ref={container}>
    <form className="search-box" role="search" onSubmit={(event) => {
      event.preventDefault()
      if (results[0]) go(results[0].slug)
      else navigate('/articles?' + new URLSearchParams({ q: trimmed }))
    }}>
      <Search size={17} aria-hidden="true" />
      <label htmlFor="global-search" className="visually-hidden">Поиск по вики</label>
      <input id="global-search" type="search" value={query} placeholder="Поиск по вики…"
        onChange={(event) => { setQuery(event.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)} />
      {query && <button className="icon-btn" type="button" aria-label="Очистить запрос" onClick={() => { setQuery(''); setOpen(false) }}><X size={15} /></button>}
    </form>
    {open && query && <div className="search-dropdown" role="listbox" aria-label="Результаты поиска">
      {results.length > 0 ? <>
        <ul className="search-dropdown-list">
          {results.map(article => (
            <li key={article.slug} role="option">
              <Link className="search-result-item" to={articlePath(article.slug)} onClick={() => go(article.slug)}>
                <span className="search-result-title">{article.title}</span>
                <span className="search-result-meta">{article.category} · {article.tags.map(tag => '#' + tag).join(' ')}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link className="search-dropdown-more" to={'/articles?' + new URLSearchParams({ q: trimmed })} onClick={() => { setOpen(false); setQuery('') }}>
          Все результаты <ArrowRight size={15} />
        </Link>
      </> : <p className="search-empty">Ничего не найдено. Попробуйте другой запрос.</p>}
    </div>}
  </div>
}

function ArticleRoute({ articles }: { articles: Article[] }) {
  const { slug } = useParams()
  const article = articles.find(item => item.slug === slug)
  return article ? <ArticlePage key={article.slug} article={article} articles={articles} /> : <MissingPage />
}

function App() {
  const [theme, setStoredTheme] = useStorage('theme', 'dark', isTheme)
  const [temporaryTheme, setTemporaryTheme] = useState<'dark' | 'light'>()
  const [rawLocal, setRawLocal] = useStorage('articles', [], isStringArray)
  const [menu, setMenu] = useState(false)
  const location = useLocation()
  const currentTheme = temporaryTheme ?? theme
  const local = useMemo(() => rawLocal.flatMap(raw => {
    try { return [parseArticle(raw)] } catch { return [] }
  }), [rawLocal])
  const articles = useMemo(() => [...new Map([...seedArticles, ...local].map(article => [article.slug, article])).values()]
    .filter(article => !article.draft).sort((a, b) => b.date.localeCompare(a.date)), [local])

  useEffect(() => {
    document.documentElement.dataset.bsTheme = currentTheme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', currentTheme === 'light' ? '#f8fafc' : '#111419')
  }, [currentTheme])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    const article = articles.find(item => item.slug === location.pathname.split('/')[2])
    const section = ({ '/graph': 'Граф знаний', '/glossary': 'Глоссарий', '/teaching': 'Преподавание', '/admin': 'Редактор Markdown' } as Record<string, string>)[location.pathname]
    document.title = (article?.title ?? section ?? 'Учебная вики') + ' · Лекторий'
  }, [location.pathname, articles])

  function toggleTheme() {
    const next = currentTheme === 'dark' ? 'light' : 'dark'
    try {
      setStoredTheme(next)
      setTemporaryTheme(undefined)
    } catch {
      setTemporaryTheme(next)
    }
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main" onClick={(event) => {
      event.preventDefault()
      document.getElementById('main')?.focus()
    }}>Перейти к содержимому</a>
    <header className="site-header">
      <div className="site-container header-inner">
        <Link className="brand" to="/" aria-label="Лекторий — главная" onClick={() => setMenu(false)}>
          <span className="brand-mark"><Code2 size={21} strokeWidth={2.2} /></span><span>Лекторий</span>
        </Link>
        <nav id="primary-menu" aria-label="Основное меню" className={'main-nav ' + (menu ? 'menu-open' : '')}>
          {navItems.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setMenu(false)}
            className={({ isActive }) => (isActive || (to === '/articles' && location.pathname === '/')) ? 'nav-current' : ''}
            aria-current={to === '/articles' && location.pathname === '/' ? 'page' : undefined}>
            {Icon && <Icon size={16} />} {label}
          </NavLink>)}
        </nav>
        <div className="header-actions">
          <GlobalSearch articles={articles} />
          <NavLink to="/admin" className="editor-link" onClick={() => setMenu(false)} aria-label="Редактор Markdown"><FileText size={17} /> <span>Редактор</span></NavLink>
          <button type="button" className="icon-btn theme-button" onClick={toggleTheme}
            aria-label={currentTheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            title={currentTheme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}>{currentTheme === 'dark' ? <Sun size={19} /> : <Moon size={18} />}</button>
          <button type="button" className="icon-btn mobile-menu" aria-controls="primary-menu" aria-expanded={menu}
            aria-label={menu ? 'Закрыть меню' : 'Открыть меню'} onClick={() => setMenu(!menu)}>{menu ? <X size={21} /> : <Menu size={21} />}</button>
        </div>
      </div>
    </header>

    <main id="main" className="site-container site-main" tabIndex={-1}>
      <Suspense fallback={<p role="status" className="loading">Загрузка…</p>}>
        <Routes>
          <Route path="/" element={<Catalog articles={articles} />} />
          <Route path="/articles" element={<Catalog articles={articles} />} />
          <Route path="/articles/:slug" element={<ArticleRoute articles={articles} />} />
          <Route path="/teaching" element={<Teaching articles={articles} />} />
          <Route path="/glossary" element={<Glossary articles={articles} />} />
          <Route path="/graph" element={<Graph articles={articles} />} />
          <Route path="/admin" element={<Admin articles={articles} local={local} seeds={seedArticles}
            onSave={(article, previous) => setRawLocal([...local.filter(item => item.slug !== previous && item.slug !== article.slug).map(item => item.raw), article.raw])}
            onRemove={(slug) => setRawLocal(local.filter(item => item.slug !== slug).map(item => item.raw))}
          />} />
          <Route path="*" element={<MissingPage />} />
        </Routes>
      </Suspense>
    </main>
    <footer className="site-footer"><div className="site-container footer-inner">
      <Link to="/" className="footer-brand"><Code2 size={18} /> Лекторий</Link>
      <span>Учебная вики</span>
      <Link to="/graph">Граф знаний</Link>
    </div></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>)
