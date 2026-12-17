'use client'

import { useState } from 'react'
import { BookOpen, ChevronDown, ChevronRight, ListPlus, SlidersHorizontal } from 'lucide-react'
import type { Settings } from '@/lib/game'
import type { Health, Signal } from '@/lib/health'

type Props = {
  health: Health
  settings: Settings
  setSettings: (s: Settings) => void
  onTodo: (text: string) => void
  onFix: (fix: NonNullable<Signal['fix']>) => void
  /** Abre la nota de la wiki que sirve de guía para esa etiqueta (null si todavía no la escribiste). */
  guideFor: (tag: string) => { id: string; title: string } | null
  onOpenGuide: (id: string) => void
}

const num = (v: string, max: number) => Math.max(0, Math.min(max, Number(v.replace(',', '.')) || 0))

// ¿Es momento de buscar otra plataforma? Semáforo con el motivo de cada alerta y qué hacer.
export function HealthPanel({ health, settings, setSettings, onTodo, onFix, guideFor, onOpenGuide }: Props) {
  const [open, setOpen] = useState(health.level !== 'ok')
  const [sent, setSent] = useState<Set<string>>(new Set())
  // Los ajustes son configuración, no alertas: quedan plegados salvo que no hayas cargado ninguno.
  const configured = !!(settings.rateFloor || settings.weeklyHours || settings.minProcesses || settings.maxWeeklyHours || settings.fixedCosts || settings.taxCap)
  const [tuning, setTuning] = useState(!configured)
  const alerts = health.signals.filter((s) => s.level !== 'info').length
  if (!health.signals.length && health.headline.startsWith('Todavía')) return null

  return (
    <section className={`health health-${health.level}`} aria-label="Salud de tus ingresos">
      <button className="health-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <i className="health-dot" />
        <span><strong>{health.headline}</strong><small>{health.working} plataforma{health.working === 1 ? '' : 's'} con trabajo en 14 días{alerts > 0 ? ` · ${alerts} alerta${alerts === 1 ? '' : 's'}` : ''}</small></span>
        {open ? <ChevronDown /> : <ChevronRight />}
      </button>
      {open && (
        <div className="health-body">
          {health.signals.length === 0 && <p className="muted-line">Tenés cuentas con trabajo, ninguna se quedó sin tareas y la tarifa está sobre tu piso.</p>}
          <ul>
            {health.signals.map((s) => (
              <li key={s.id} className={`signal signal-${s.level}`}>
                <div><strong>{s.title}</strong><span>{s.detail}</span></div>
                {s.guide && guideFor(s.guide) && <button className="ghost-button" onClick={() => onOpenGuide(guideFor(s.guide!)!.id)} title={guideFor(s.guide)!.title}><BookOpen /> Guía</button>}
                {s.fix && <button className="ghost-button" onClick={() => onFix(s.fix!)}>{s.fix.label}</button>}
                {s.todo && <button className="ghost-button" disabled={sent.has(s.id)} onClick={() => { onTodo(s.todo!); setSent((cur) => new Set(cur).add(s.id)) }} title="Anotarlo como pendiente en el backlog"><ListPlus /> {sent.has(s.id) ? 'En el backlog' : 'Al backlog'}</button>}
              </li>
            ))}
          </ul>
          <button className="text-button health-tune" onClick={() => setTuning((t) => !t)} aria-expanded={tuning}><SlidersHorizontal /> {tuning ? 'Ocultar ajustes del semáforo' : 'Ajustar el semáforo'}</button>
          {tuning && <div className="health-settings">
            <label>Tu piso de tarifa<span className="rate-input"><span>US$</span><input inputMode="decimal" value={settings.rateFloor || ''} onChange={(e) => setSettings({ ...settings, rateFloor: num(e.target.value, 1000) })} placeholder="sin piso" /><span>/h</span></span></label>
            <label>Horas por semana que querés trabajar<span className="rate-input"><input inputMode="decimal" value={settings.weeklyHours || ''} onChange={(e) => setSettings({ ...settings, weeklyHours: num(e.target.value, 100) })} placeholder="sin meta" /><span>h</span></span></label>
            <label>Postulaciones abiertas mínimas<span className="rate-input"><input inputMode="numeric" value={settings.minProcesses || ''} onChange={(e) => setSettings({ ...settings, minProcesses: Math.round(num(e.target.value, 20)) })} placeholder="no avisar" /></span></label>
            <label>Techo de horas por semana<span className="rate-input"><input inputMode="decimal" value={settings.maxWeeklyHours || ''} onChange={(e) => setSettings({ ...settings, maxWeeklyHours: num(e.target.value, 120) })} placeholder="sin techo" /><span>h</span></span></label>
            <label>Gastos fijos por mes<span className="rate-input"><span>US$</span><input inputMode="decimal" value={settings.fixedCosts || ''} onChange={(e) => setSettings({ ...settings, fixedCosts: num(e.target.value, 100000) })} placeholder="sin cargar" /></span></label>
            <label>Tope anual de facturación<span className="rate-input"><span>US$</span><input inputMode="decimal" value={settings.taxCap || ''} onChange={(e) => setSettings({ ...settings, taxCap: num(e.target.value, 10000000) })} placeholder="no avisar" /></span></label>
            <small className="field-help">Con el piso, una plataforma que te rinde menos (contando exámenes y onboarding sin pago) avisa. Con menos postulaciones abiertas que el mínimo, te sugiere postularte (siempre buscando). Con los gastos fijos se hace la prueba de supervivencia: si perdés la plataforma que más te da, ¿con el resto llegás? El tope anual es el de tu categoría (ej. monotributo) pasado a dólares: avisa al 80%. Quedan sólo en este navegador. Vacío = no avisa.</small>
          </div>}
        </div>
      )}
    </section>
  )
}
