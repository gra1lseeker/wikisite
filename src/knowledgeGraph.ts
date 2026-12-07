import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3-force'
import type { SimulationLinkDatum, SimulationNodeDatum } from 'd3-force'
import type { Article } from './wiki'

export type KnowledgeNode = SimulationNodeDatum & { id: string; label: string; article?: Article; tag?: string }
export type KnowledgeEdge = { source: string; target: string; kind: 'wiki' | 'tag' }

export function buildGraph(articles: Article[], showTags: boolean) {
  const nodes: KnowledgeNode[] = []
  const edges: KnowledgeEdge[] = []
  const slugs = new Set(articles.map(article => article.slug))
  const tags = new Set<string>()
  for (const article of articles) {
    nodes.push({ id: article.slug, label: article.title, article })
    for (const target of article.targets) {
      if (slugs.has(target)) edges.push({ source: article.slug, target, kind: 'wiki' })
    }
    if (showTags) for (const tag of article.tags) {
      const id = 'tag:' + tag
      tags.add(tag)
      edges.push({ source: article.slug, target: id, kind: 'tag' })
    }
  }
  for (const tag of tags) nodes.push({ id: 'tag:' + tag, label: '#' + tag, tag })
  return { nodes, edges }
}

export const graphWidth = 900
export const graphHeight = 600

export function layoutGraph(articles: Article[], showTags: boolean) {
  const { nodes, edges } = buildGraph(articles, showTags)
  const links: SimulationLinkDatum<KnowledgeNode>[] = edges.map(({ source, target }) => ({ source, target }))
  if (nodes.length) {
    forceSimulation(nodes).stop()
      .force('links', forceLink<KnowledgeNode, SimulationLinkDatum<KnowledgeNode>>(links).id(node => node.id).distance(99).strength(0.3))
      .force('charge', forceManyBody().strength(-250))
      .force('collision', forceCollide<KnowledgeNode>().radius(node => node.article ? 40 : 32))
      .force('center', forceCenter())
      .tick(175)
  }
  const extentX = Math.max(130, ...nodes.map(node => Math.abs(node.x ?? 0)))
  const extentY = Math.max(100, ...nodes.map(node => Math.abs(node.y ?? 0)))
  const scaleX = Math.min((graphWidth / 2 - 100) / extentX, 2.8)
  const scaleY = Math.min((graphHeight / 2 - 50) / extentY, 1.65)
  const placed = new Map(nodes.map(node => [node.id, { ...node, x: (node.x ?? 0) * scaleX, y: (node.y ?? 0) * scaleY }]))
  const positions = [...placed.values()]

  const occupied = positions.map(node => ({ left: node.x - 12, right: node.x + 12, top: node.y - 12, bottom: node.y + 12 }))
  const labels = new Map<string, { text: string; x: number; y: number; anchor: 'middle' | 'start' | 'end'; visible: boolean }>()
  for (const node of positions) {
    const limit = node.article ? 23 : 21
    const text = node.label.length > limit ? node.label.slice(0, limit - 1) + '…' : node.label
    const width = text.length * (node.article ? 7.3 : 6.6) + 10
    const candidates = [
      { x: 0, y: 27, anchor: 'middle' as const },
      { x: 0, y: -16, anchor: 'middle' as const },
      { x: 16, y: 4, anchor: 'start' as const },
      { x: -16, y: 4, anchor: 'end' as const },
    ]
    const candidate = candidates.find(({ x, y, anchor }) => {
      const left = node.x + x - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0)
      const box = { left, right: left + width, top: node.y + y - 14, bottom: node.y + y + 4 }
      if (box.left < -graphWidth / 2 + 5 || box.right > graphWidth / 2 - 5
        || occupied.some(other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) return false
      occupied.push(box)
      return true
    })
    labels.set(node.id, { ...(candidate ?? candidates[0]), text, visible: Boolean(candidate) })
  }
  return { nodes: positions, edges, placed, labels }
}
