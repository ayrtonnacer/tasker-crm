'use client'

import { useState } from 'react'
import { ArrowRight, Check, ListPlus, X } from 'lucide-react'
import type { ReviewStep, StepAction } from '@/lib/review'
import { WEEKDAYS } from '@/lib/review'

type Props = {
  steps: ReviewStep[]
  reviewDay: number
  setReviewDay: (day: number) => void
  onTodo: (text: string) => void
  onGo: (where: StepAction) => void
  onFinish: (summary: { todos: number }) => void
  onClose: () => void
}

const GO_LABEL: Record<StepAction, string> = { semaforo: 'Ver el semáforo', radar: 'Abrir el radar', postulaciones: 'Ver postulaciones', pagos: 'Ver pagos', tareas: 'Ver backlog' }

// Revisión del sprint (una por semana) paso a paso. Los pasos salen de lib/review.ts; acá sólo se marcan y se mandan cosas al backlog.
export function ReviewModal({ steps, reviewDay, setReviewDay, onTodo, onGo, onFinish, onClose }: Props) {
  const [done, setDone] = useState<Set<string>>(new Set())
  const [todos, setTodos] = useState(0)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const [extra, setExtra] = useState('')
  const toggle = (id: string) => setDone((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const send = (key: string, text: string) => { onTodo(text); setTodos((n) => n + 1); setSent((cur) => new Set(cur).add(key)) }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide review-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Cerrar"><X /></button>
        <h2>Revisión del sprint</h2>
        <p>Veinte minutos para mirar todo el negocio. Lo que vayas a hacer, mandalo al backlog: al terminar, la app arma el sprint de la semana con lo que vence y lo más prioritario.</p>
        <ol className="review-steps">
          {steps.map((s) => (
            <li key={s.id} className={done.has(s.id) ? 'review-done' : ''}>
              <button className="review-check" onClick={() => toggle(s.id)} aria-pressed={done.has(s.id)} aria-label={`Marcar ${s.title} como revisado`}>{done.has(s.id) && <Check />}</button>
              <div className="review-body">
                <strong>{s.title}{s.count > 0 && <small className="review-count">{s.count}</small>}</strong>
                <span>{s.detail}</span>
                {!!s.items?.length && <ul>{s.items.map((it) => {
                  const todo = s.todos?.[it]
                  const key = `${s.id}:${it}`
                  return <li key={it} className={todo ? 'review-item-todo' : ''}><span>{it}</span>{todo && <button className="text-button" disabled={sent.has(key)} onClick={() => send(key, todo)} title={todo}><ListPlus /> {sent.has(key) ? 'En el backlog' : 'Al backlog'}</button>}</li>
                })}</ul>}
                <div className="pipeline-actions">
                  {s.todo && <button className="ghost-button" disabled={sent.has(s.id)} onClick={() => send(s.id, s.todo!)}><ListPlus /> {sent.has(s.id) ? 'En el backlog' : s.todo}</button>}
                  {s.go && <button className="ghost-button" onClick={() => onGo(s.go!)}>{GO_LABEL[s.go]} <ArrowRight /></button>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <form className="review-extra" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) { send(`x${todos}`, extra.trim()); setExtra('') } }}>
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Otra cosa para esta semana… (Enter la manda al backlog)" aria-label="Agregar al backlog" />
        </form>
        <div className="modal-actions review-actions">
          <label className="review-day">Revisar los<select value={reviewDay} onChange={(e) => setReviewDay(Number(e.target.value))}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
          <button className="ghost-button" onClick={onClose}>Seguir después</button>
          <button className="primary-button" onClick={() => onFinish({ todos })}><Check /> Terminé: armar el sprint</button>
        </div>
      </div>
    </div>
  )
}
