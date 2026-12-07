import { BookOpen, Crosshair, GitFork, Hash, Minus, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { graphHeight, graphWidth, layoutGraph } from '../knowledgeGraph'
import { articleFilters, articlePath } from '../wiki'
import type { Article } from '../wiki'
import { ArticleLinks, CategoryIcon } from './Catalog'

const initialView = { x: 0, y: 0, zoom: 1 }

export default function Graph({ articles }: { articles: Article[] }) {
  const [params, setParams] = useSearchParams()
  const [showTags, setShowTags] = useState(true)
  const [view, setView] = useState(initialView)
  const drawing = useRef<SVGSVGElement>(null)
  const drag = useRef<{ pointer: number; x: number; y: number; transform: DOMMatrix } | null>(null)
  const { nodes, edges, placed, labels } = useMemo(() => layoutGraph(articles, showTags), [articles, showTags])
  const requestedNode = params.get('focus') ?? ''
  const selected = placed.get(requestedNode)
  const linkedEdges = selected ? edges.filter(edge => edge.source === selected.id || edge.target === selected.id) : []
  const related = new Set(selected ? [selected.id, ...linkedEdges.flatMap(edge => [edge.source, edge.target])] : [])
  const outgoing = selected?.article ? articles.filter(article => selected.article?.targets.includes(article.slug)) : []
  const incoming = selected?.article ? articles.filter(article => article.targets.includes(selected.id)) : []
  const withTag = selected?.tag ? articles.filter(article => related.has(article.slug)) : []
  const wikiEdges = edges.filter(edge => edge.kind === 'wiki').length

  function select(id: string) {
    const next = new URLSearchParams(params)
    if (id) next.set('focus', id)
    else next.delete('focus')
    setParams(next, { replace: true })
  }

  function zoom(amount: number) {
    setView(current => ({ ...current, zoom: Math.min(3, Math.max(0.65, current.zoom * amount)) }))
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || !drawing.current) return
    const transform = drawing.current.getScreenCTM()?.inverse()
    if (!transform) return
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, transform }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const previous = drag.current
    if (!previous || previous.pointer !== event.pointerId) return
    const difference = new DOMPoint(event.clientX - previous.x, event.clientY - previous.y, 0, 0).matrixTransform(previous.transform)
    setView(current => ({ ...current, x: current.x + difference.x, y: current.y + difference.y }))
    drag.current = { ...previous, x: event.clientX, y: event.clientY }
  }

  return <>
    <div className="page-intro">
      <div className="eyebrow"><GitFork size={16} /> Навигация по вики</div>
      <h1>Граф знаний</h1>
      <p>Откройте узел, чтобы увидеть исходящие ссылки, обратные ссылки и связанные темы.</p>
    </div>
    <div className="graph-layout">
      <section className="panel graph-frame" aria-label="Интерактивная карта">
        <div className="graph-toolbar">
          <div className="graph-stats"><span><BookOpen size={16} /> Статьи <b>{articles.length}</b></span><span><GitFork size={16} /> Ссылки <b>{wikiEdges}</b></span></div>
          <label className="form-check form-switch"><input className="form-check-input" type="checkbox" checked={showTags}
            onChange={(event) => {
              setShowTags(event.target.checked)
              if (!event.target.checked && selected?.tag) select('')
            }} /> Показать теги</label>
        </div>
        <div className="graph-canvas">
          <svg ref={drawing} className="knowledge-graph" viewBox={`0 0 ${graphWidth} ${graphHeight}`}
            aria-label="Узлы статей и тегов" onPointerDown={startDrag} onPointerMove={moveDrag}
            onLostPointerCapture={() => { drag.current = null }}>
            <g transform={`translate(${graphWidth / 2 + view.x}, ${graphHeight / 2 + view.y}) scale(${view.zoom})`}>
              {edges.map(edge => {
                const source = placed.get(edge.source)
                const target = placed.get(edge.target)
                if (!source || !target) return null
                const active = selected && (source.id === selected.id || target.id === selected.id)
                return <line key={edge.source + '/' + edge.target} x1={source.x} y1={source.y} x2={target.x} y2={target.y}
                  className={`graph-edge ${edge.kind} ${active ? 'highlighted' : selected ? 'subdued' : ''}`} />
              })}
              {nodes.map(node => {
                const label = labels.get(node.id)
                return <g key={node.id} className={`graph-node ${node.tag ? 'graph-tag' : 'graph-article'} ${selected?.id === node.id ? 'chosen' : ''} ${selected && !related.has(node.id) ? 'subdued' : ''}`}
                role="button" aria-label={node.label} aria-pressed={selected?.id === node.id} tabIndex={0} transform={`translate(${node.x}, ${node.y})`}
                onPointerDown={(event) => event.stopPropagation()} onClick={() => select(node.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    select(node.id)
                  }
                }}>
                <circle r={22} className="graph-hit-area" />
                <circle r={node.tag ? 6 : 9} className="graph-dot" />
                {label && <text x={label.x} y={label.y} textAnchor={label.anchor} className={label.visible ? '' : 'crowded-label'}>{label.text}</text>}
              </g>})}
            </g>
          </svg>
          <div className="graph-controls" aria-label="Масштаб карты">
            <button type="button" className="icon-btn" aria-label="Увеличить масштаб" onClick={() => zoom(1.25)}><Plus size={19} /></button>
            <button type="button" className="icon-btn" aria-label="Уменьшить масштаб" onClick={() => zoom(0.8)}><Minus size={19} /></button>
            <button type="button" className="icon-btn" aria-label="Сбросить вид" onClick={() => setView(initialView)}><Crosshair size={19} /></button>
          </div>
        </div>
        <div className="graph-legend"><span><i className="legend-article" /> Статья</span><span><i className="legend-tag" /> Тег</span><span><i className="legend-edge" /> Связь</span></div>
      </section>
      <aside className="panel node-panel" aria-live="polite">
        <label className="form-label" htmlFor="graph-node">Узел графа</label>
        <select className="form-select" id="graph-node" value={selected?.id ?? ''} onChange={(event) => select(event.target.value)}>
          <option value="">Выберите узел</option>
          <optgroup label="Статьи">{nodes.filter(node => node.article).map(node => <option key={node.id} value={node.id}>{node.label}</option>)}</optgroup>
          {showTags && <optgroup label="Теги">{nodes.filter(node => node.tag).map(node => <option key={node.id} value={node.id}>{node.label}</option>)}</optgroup>}
        </select>
        {selected ? <div className="node-detail">
          {selected.article ? <CategoryIcon category={selected.article.category} /> : <span className="category-icon violet"><Hash size={20} /></span>}
          <h2>{selected.label}</h2>
          {selected.article && <p>{selected.article.summary}</p>}
          <Link className="btn btn-primary" to={selected.article ? articlePath(selected.id) : articleFilters('tag', selected.tag ?? '')}>
            {selected.article ? 'Открыть статью' : 'Все статьи с тегом'}
          </Link>
          {outgoing.length > 0 && <><h3 className="eyebrow mt-4">Ссылки из статьи</h3><ArticleLinks articles={outgoing} /></>}
          {incoming.length > 0 && <><h3 className="eyebrow mt-4">Ссылаются сюда</h3><ArticleLinks articles={incoming} /></>}
          {withTag.length > 0 && <><h3 className="eyebrow mt-4">Связанные статьи</h3><ArticleLinks articles={withTag} /></>}
        </div> : <p className="mt-4 mb-0 muted">Здесь появятся описание и связи выбранного узла.</p>}
      </aside>
    </div>
  </>
}
