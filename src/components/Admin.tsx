import { Download, Eye, FileCode2, FilePlus2, FileUp, Save, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { downloadMarkdown } from '../useStorage'
import { articlePath, parseArticle, TEMPLATE } from '../wiki'
import type { Article } from '../wiki'
import { Markdown } from './Markdown'

type EditorProps = {
  articles: Article[]
  local: Article[]
  seeds: Article[]
  onSave: (article: Article, previous: string) => void
  onRemove: (slug: string) => void
}

export default function Admin({ articles, local, seeds, onSave, onRemove }: EditorProps) {
  const [source, setSource] = useState(TEMPLATE)
  const [baseSlug, setBaseSlug] = useState('')
  const [filename, setFilename] = useState('')
  const [showPreview, setShowPreview] = useState(true)
  const [status, setStatus] = useState<{ text: string; slug?: string; error?: boolean }>()
  const [remove, setRemove] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const saved = local.some(article => article.slug === baseSlug)
  const builtIn = seeds.some(article => article.slug === baseSlug)
  const base = [...local, ...seeds].find(article => article.slug === baseSlug)
  const options = new Map([...seeds, ...local].map(article => [article.slug, article]))

  const preview = useMemo(() => {
    try {
      return { article: parseArticle(source, filename) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Не удалось прочитать Markdown.' }
    }
  }, [source, filename])

  function load(slug: string) {
    setBaseSlug(slug)
    setFilename('')
    setStatus(undefined)
    setRemove(false)
    setSource(options.get(slug)?.raw ?? TEMPLATE)
  }

  function save() {
    if (!preview.article) {
      setStatus({ text: preview.error ?? 'Проверьте Markdown.', error: true })
      return
    }
    const article = preview.article
    if ((builtIn && baseSlug !== article.slug) || (article.slug !== baseSlug && options.has(article.slug))) {
      setStatus({ text: builtIn ? 'У встроенной статьи slug фиксирован.' : 'Статья с таким slug уже есть. Выберите её в списке для редактирования или измените slug.', error: true })
      return
    }
    try {
      onSave(article, baseSlug)
      setBaseSlug(article.slug)
      setRemove(false)
      setStatus({ text: article.draft ? 'Черновик сохранён в этом браузере.' : 'Статья сохранена в этом браузере.', slug: article.draft ? undefined : article.slug })
    } catch {
      setStatus({ text: 'Браузер не смог записать статью. Скачайте Markdown, чтобы сохранить правки.', error: true })
    }
  }

  return <>
    <div className="page-intro">
      <div className="eyebrow"><FileCode2 size={16} /> Управление материалами</div>
      <h1>Редактор Markdown</h1>
      <p>Создавайте статьи из шаблона или импортируйте файл .md. Статьи и черновики сохраняются в этом браузере.</p>
    </div>
    <div className="panel editor-toolbar">
      <div>
        <label className="visually-hidden" htmlFor="edit-document">Статья для редактирования</label>
        <select className="form-select" id="edit-document" value={baseSlug} onChange={(event) => load(event.target.value)}>
          <option value="">Новая статья</option>
          {[...options.values()].map(article => <option key={article.slug} value={article.slug}>{article.title}{article.draft ? ' (черновик)' : ''}</option>)}
        </select>
      </div>
      <div className="editor-actions">
        <button className="btn btn-outline-secondary" type="button" onClick={() => load('')}><FilePlus2 size={16} /> Шаблон</button>
        <button className="btn btn-outline-secondary" type="button" onClick={() => fileInput.current?.click()}><FileUp size={16} /> Импорт .md</button>
        <input ref={fileInput} type="file" accept=".md,.markdown,text/markdown" hidden onChange={async event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          if (!/\.(md|markdown)$/i.test(file.name)) {
            setStatus({ text: 'Выберите файл .md или .markdown.', error: true })
            return
          }
          try {
            const raw = await file.text()
            const fallback = file.name.replace(/\.(md|markdown)$/i, '')
            setSource(raw)
            setBaseSlug('')
            setFilename(fallback)
            setRemove(false)
            setStatus({ text: 'Файл открыт в редакторе. Нажмите «Сохранить», чтобы добавить статью.' })
          } catch {
            setStatus({ text: 'Не удалось прочитать файл.', error: true })
          }
        }} />
        <button className="btn btn-outline-secondary" type="button" onClick={() => downloadMarkdown(source, (preview.article?.slug ?? (filename || 'article')) + '.md')}><Download size={16} /> Скачать .md</button>
        <button className="btn btn-primary" type="button" onClick={save}><Save size={16} /> Сохранить</button>
      </div>
    </div>
    {status && <div className={'editor-status ' + (status.error ? 'inline-error' : '')} role={status.error ? 'alert' : 'status'}>
      {status.text} {status.slug && <Link to={articlePath(status.slug)}>Открыть статью</Link>}
    </div>}
    <div className={'editor-grid ' + (!showPreview ? 'editor-wide' : '')}>
      <section className="panel editor-section">
        <div className="editor-heading"><label htmlFor="markdown-source">Исходник</label>
          <button type="button" className="text-button" aria-pressed={showPreview} onClick={() => setShowPreview(!showPreview)}><Eye size={16} /> Предпросмотр</button>
        </div>
        <textarea id="markdown-source" className="form-control" value={source} spellCheck={false} onChange={(event) => {
          setSource(event.target.value)
          setStatus(undefined)
        }} />
      </section>
      {showPreview && <section className="panel editor-section preview-section" aria-label="Предпросмотр статьи">
        <div className="editor-heading"><h2>Предпросмотр</h2>{preview.article?.draft && <span className="tag">Черновик</span>}</div>
        <div className="editor-preview">
          {preview.article ? <>
            <h3>{preview.article.title}</h3>
            {preview.article.summary && <p className="muted">{preview.article.summary}</p>}
            {preview.article.parts.map((part, index) => <div key={index}>
              <Markdown source={part.markdown} articles={articles} />
              {part.quiz && <div className="preview-quiz"><strong>Самопроверка</strong><p>{part.quiz.question}</p><ol>{part.quiz.options.map((option, i) => <li key={i}>{option}{i + 1 === part.quiz?.answer ? ' ✓' : ''}</li>)}</ol><p>{part.quiz.explanation}</p></div>}
            </div>)}
          </> : <p className="inline-error">{preview.error}</p>}
        </div>
      </section>}
    </div>
    <div className="editor-help">
      <div>
        <p>Категории задаются в поле <code>category</code>. Связи записываются как <code>[[slug|текст ссылки]]</code>. Для черновика укажите <code>draft: true</code>.</p>
        <button className="text-button" type="button" onClick={() => downloadMarkdown(TEMPLATE, 'article-template.md')}><Download size={16} /> Скачать чистый шаблон</button>
      </div>
      {saved && <div className="editor-remove">
        {remove ? <>
          <span>{builtIn ? 'Восстановить встроенную версию?' : 'Удалить сохранённую статью?'}</span>
          <button type="button" className="btn btn-outline-danger" onClick={() => {
            try {
              onRemove(baseSlug)
              setSource(seeds.find(article => article.slug === baseSlug)?.raw ?? TEMPLATE)
              if (!builtIn) setBaseSlug('')
              setRemove(false)
              setStatus({ text: builtIn ? 'Встроенная версия восстановлена.' : 'Локальная статья удалена.' })
            } catch {
              setStatus({ text: 'Браузер не смог сохранить изменение.', error: true })
            }
          }}>Подтвердить</button>
          <button className="text-button" type="button" onClick={() => setRemove(false)}>Отмена</button>
        </> : <button className="text-button" type="button" onClick={() => setRemove(true)} aria-label={builtIn ? 'Сбросить правки статьи' : 'Удалить статью'}>
          <Trash2 size={16} /> {builtIn ? 'Сбросить правки' : 'Удалить статью'}
        </button>}
      </div>}
      {base && source !== base.raw && <span className="visually-hidden">Есть несохранённые изменения</span>}
    </div>
  </>
}
