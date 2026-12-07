import { ArrowLeft, ArrowUpRight, Check, Clock3, GitFork, Link2, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isStringArray, useStorage } from '../useStorage'
import { articleFilters } from '../wiki'
import type { Article, Quiz } from '../wiki'
import { ArticleLinks, CategoryIcon } from './Catalog'
import { Markdown, QuizCard } from './Markdown'

function quizKey(slug: string, index: number, quiz: Quiz) {
  let hash = 2166136261
  for (const char of JSON.stringify(quiz)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return [slug, index, hash >>> 0].join(':')
}

export default function ArticlePage({ article, articles }: { article: Article; articles: Article[] }) {
  const [persisted, saveProgress] = useStorage('progress', [], isStringArray)
  const [temporary, setTemporary] = useState<string[]>([])
  const [copyStatus, setCopyStatus] = useState('')
  const keys = article.parts.flatMap((part, index) => part.quiz ? [quizKey(article.slug, index, part.quiz)] : [])
  const completed = new Set([...persisted, ...temporary])
  const passed = keys.filter(key => completed.has(key)).length
  const outgoing = articles.filter(item => article.targets.includes(item.slug))
  const incoming = articles.filter(item => item.targets.includes(article.slug))
  let locked = false

  function pass(key: string) {
    try {
      saveProgress([...new Set([...persisted, ...temporary, key])])
    } catch {
      setTemporary([...temporary, key])
    }
  }

  return <>
    <div className="backline">
      <Link to="/articles" className="subtle-link"><ArrowLeft size={17} /> Все статьи</Link>
      <button type="button" className="text-button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href)
          setCopyStatus('Ссылка скопирована')
        } catch {
          setCopyStatus('Скопируйте адрес из строки браузера')
        }
      }}><Link2 size={17} /> {copyStatus || 'Скопировать ссылку'}</button>
    </div>
    <div className="article-layout">
      <article className="panel reading-panel">
        <header className="reading-header">
          <div className="article-meta"><CategoryIcon category={article.category} /><span>{article.category}</span><span className="read-time"><Clock3 size={15} /> {article.minutes} мин</span></div>
          <h1>{article.title}</h1>
          {article.summary && <p>{article.summary}</p>}
          <div className="chip-list">{article.tags.map(tag => <Link className="tag" key={tag} to={articleFilters('tag', tag)}>#{tag}</Link>)}</div>
        </header>
        {article.parts.map((part, index) => {
          if (locked) return null
          const key = part.quiz ? quizKey(article.slug, index, part.quiz) : ''
          const done = completed.has(key)
          const lockNext = !!part.quiz && !done && index < article.parts.length - 1
          locked = lockNext
          return <section key={key || index}>
            {part.markdown && <Markdown source={part.markdown} articles={articles} />}
            {part.quiz && <QuizCard quiz={part.quiz} done={done} onPass={() => pass(key)} />}
            {lockNext && <div className="lesson-lock"><LockKeyhole size={18} /> Следующий раздел откроется после верного ответа.</div>}
          </section>
        })}
      </article>
      <aside className="article-aside">
        {keys.length > 0 && <section className="panel sidebar-panel">
          <h2 className="eyebrow"><Check size={17} /> Самопроверка</h2>
          <p className="progress-summary" role="status">Пройдено {passed} из {keys.length}</p>
          <div className="progress" role="progressbar" aria-label="Прогресс статьи" aria-valuenow={passed} aria-valuemin={0} aria-valuemax={keys.length}>
            <div className="progress-bar" style={{ width: (100 * passed / keys.length) + '%' }} />
          </div>
        </section>}
        <section className="panel sidebar-panel">
          <h2 className="eyebrow"><GitFork size={16} /> Связи статьи</h2>
          {outgoing.length > 0 && <><h3 className="mini-title">Ссылки из статьи</h3><ArticleLinks articles={outgoing} /></>}
          {incoming.length > 0 && <><h3 className="mini-title">Ссылаются сюда</h3><ArticleLinks articles={incoming} /></>}
          {!outgoing.length && !incoming.length && <p className="muted mt-2">У статьи пока нет связей.</p>}
          <Link className="subtle-link mt-3" to={'/graph?' + new URLSearchParams({ focus: article.slug })}>Показать в графе <ArrowUpRight size={16} /></Link>
        </section>
      </aside>
    </div>
  </>
}
