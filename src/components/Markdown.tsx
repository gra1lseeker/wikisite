import 'katex/dist/katex.min.css'
import { useId, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'
import { Check, Clipboard, Link2Off } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { Link } from 'react-router-dom'
import { articlePath, linkTarget, remarkWikiLinks } from '../wiki'
import type { Article, Quiz } from '../wiki'

function CodeBlock({ children, ...props }: ComponentPropsWithoutRef<'pre'>) {
  const block = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(block.current?.textContent ?? '')
      setCopied(true)
      setError(false)
    } catch {
      setError(true)
    }
  }

  return <div className="code-block">
    <pre ref={block} {...props}>{children}</pre>
    <button className="icon-btn copy-code" type="button" aria-label="Скопировать код" onClick={copy}>
      {copied ? <Check size={16} /> : <Clipboard size={16} />}
    </button>
    <span className="visually-hidden" role="status">{copied && 'Код скопирован'}</span>
    {error && <span className="inline-error" role="alert">Выделите и скопируйте код вручную.</span>}
  </div>
}

export function Markdown({ source, articles }: { source: string; articles: Article[] }) {
  const slugs = new Set(articles.map(article => article.slug))
  return <div className="prose">
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath, remarkWikiLinks]}
      rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
      skipHtml
      components={{
        a: ({ node: _, href, children, ...props }) => {
          const slug = href ? linkTarget(href) : undefined
          if (slug && slugs.has(slug)) return <Link to={articlePath(slug)}>{children}</Link>
          if (slug) return <span className="broken-link" title="Статья пока отсутствует"><Link2Off size={14} /> {children}</span>
          return href ? <a href={href} {...props}>{children}</a> : <span>{children}</span>
        },
        img: ({ node: _, ...props }) => <img {...props} loading="lazy" decoding="async" />,
        table: ({ node: _, ...props }) => <div className="table-responsive"><table className="table table-bordered" {...props} /></div>,
        pre: ({ node: _, ...props }) => <CodeBlock {...props} />,
      }}
    >{source}</ReactMarkdown>
  </div>
}

export function QuizCard({ quiz, done, onPass }: { quiz: Quiz; done: boolean; onPass: () => void }) {
  const id = useId()
  const [selected, setSelected] = useState<number>()
  const [incorrect, setIncorrect] = useState(false)

  return <form className="quiz panel" onSubmit={(event) => {
    event.preventDefault()
    if (selected === quiz.answer) onPass()
    else setIncorrect(true)
  }}>
    <fieldset disabled={done}>
      <legend>{quiz.question}</legend>
      {quiz.options.map((option, index) => (
        <label key={index} className={'quiz-option' + ((done ? quiz.answer === index + 1 : selected === index + 1) ? ' checked' : '')}>
          <input type="radio" name={id} className="form-check-input" checked={(done ? quiz.answer : selected) === index + 1}
            onChange={() => { setSelected(index + 1); setIncorrect(false) }} />
          {option}
        </label>
      ))}
    </fieldset>
    {!done && <button className="btn btn-primary" type="submit" disabled={selected === undefined}>Проверить ответ</button>}
    {incorrect && !done && <p className="inline-error mt-3 mb-0" role="status">Попробуйте ещё раз.</p>}
    {done && <p className="quiz-success mb-0" role="status"><Check size={18} /> {quiz.explanation}</p>}
  </form>
}
