'use client'

import { useState } from 'react'
import { ChevronDown, ChevronsLeft, ChevronsRight, Pickaxe } from 'lucide-react'
import { NavIcon } from '@/components/tracker/game-icons'

export type NavItem = { id: string; label: string }
export type NavGroup = { group: string; items: NavItem[] }
export type NavEntry = NavItem | NavGroup

/**
 * Lo principal, nada más (ver docs/norte.md): Inicio resume, Tareas es donde se trabaja (timer, sprint, backlog),
 * Finanzas junta plataformas y pagos (la estructura de la plata) y Docs es la wiki. El perfil se abre desde el
 * avatar de arriba. Estadísticas, Noticias y Contenido siguen en el código pero fuera del menú (HIDDEN_TABS en app/page.tsx).
 * Los íconos son ilustraciones a color (NavIcon en game-icons.tsx).
 * Los ids son los de siempre (la wiki sigue siendo 'Wiki' por dentro); lo que cambia es el nombre que se ve.
 */
export const NAV: NavEntry[] = [
  { id: 'Inicio', label: 'Inicio' },
  { id: 'Tareas', label: 'Tareas' },
  { group: 'Finanzas', items: [{ id: 'Plataformas', label: 'Plataformas' }, { id: 'Pagos', label: 'Pagos' }] },
  { id: 'Wiki', label: 'Docs' },
]

export const isGroup = (e: NavEntry): e is NavGroup => 'group' in e
export const NAV_ITEMS: NavItem[] = NAV.flatMap((e) => (isGroup(e) ? e.items : [e]))
export const navLabel = (id: string) => NAV_ITEMS.find((i) => i.id === id)?.label ?? id

type Props = { active: string; collapsed: boolean; onToggle: () => void; onGo: (id: string) => void }

/** Menú lateral de la compu, como el de Apollo: grupos que se abren y cierran, y achicado a íconos con un panel al pasar. */
export function SideNav({ active, collapsed, onToggle, onGo }: Props) {
  const [closed, setClosed] = useState<string[]>([])
  const item = (i: NavItem, child = false) => (
    <button key={i.id} className={`side-item ${child ? 'side-child' : ''} ${active === i.id ? 'nav-active' : ''}`} onClick={() => onGo(i.id)} title={collapsed ? i.label : undefined} aria-current={active === i.id ? 'page' : undefined}>
      {!child && <NavIcon id={i.id} size={24} />}<span>{i.label}</span>
    </button>
  )
  return (
    <aside className="side-nav" aria-label="Secciones">
      <div className="side-top">
        <div className="brand"><div className="brand-mark"><Pickaxe /></div><strong>Tasker CRM</strong></div>
        <button className="side-toggle" onClick={onToggle} aria-label={collapsed ? 'Abrir el menú' : 'Achicar el menú'} title={collapsed ? 'Abrir el menú' : 'Achicar el menú'}>{collapsed ? <ChevronsRight /> : <ChevronsLeft />}</button>
      </div>
      <nav className="side-list">
        {NAV.map((e) => {
          if (!isGroup(e)) return item(e)
          const open = !closed.includes(e.group)
          const on = e.items.some((i) => i.id === active)
          return (
            <div key={e.group} className={`side-group ${on ? 'has-active' : ''}`}>
              <button className={`side-item side-head ${collapsed && on ? 'nav-active' : ''}`} onClick={() => (collapsed ? onGo(e.items[0].id) : setClosed((c) => (open ? [...c, e.group] : c.filter((g) => g !== e.group))))} aria-expanded={collapsed ? undefined : open}>
                <NavIcon id={e.group} size={24} /><span>{e.group}</span>{!collapsed && <ChevronDown className={`side-chevron ${open ? '' : 'is-closed'}`} />}
              </button>
              {!collapsed && open && e.items.map((i) => item(i, true))}
              {collapsed && <div className="side-fly" role="menu"><strong>{e.group}</strong>{e.items.map((i) => <button key={i.id} role="menuitem" className={active === i.id ? 'nav-active' : ''} onClick={() => onGo(i.id)}>{i.label}</button>)}</div>}
            </div>
          )
        })}
      </nav>
    </aside>
  )
}

/** Barra de pestañas de abajo en el celular, como en las apps: una por sección; Finanzas abre la última que usaste. */
export function BottomNav({ active, onGo }: { active: string; onGo: (id: string) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Secciones">
      {NAV.map((e) => {
        const on = isGroup(e) ? e.items.some((i) => i.id === active) : e.id === active
        const go = isGroup(e) ? (on ? active : e.items[0].id) : e.id
        return <button key={isGroup(e) ? e.group : e.id} className={on ? 'nav-active' : ''} onClick={() => onGo(go)} aria-current={on ? 'page' : undefined}><NavIcon id={isGroup(e) ? e.group : e.id} size={30} /><span>{isGroup(e) ? e.group : e.label}</span></button>
      })}
    </nav>
  )
}

/** En el celular, arriba de una sección de un grupo (Finanzas): pasar de una a otra (Plataformas | Pagos). */
export function GroupSwitch({ active, onGo }: { active: string; onGo: (id: string) => void }) {
  const group = NAV.find((e): e is NavGroup => isGroup(e) && e.items.some((i) => i.id === active))
  if (!group) return null
  return (
    <div className="group-switch" role="tablist" aria-label={group.group}>
      {group.items.map((i) => <button key={i.id} role="tab" aria-selected={i.id === active} className={i.id === active ? 'is-on' : ''} onClick={() => onGo(i.id)}>{i.label}</button>)}
    </div>
  )
}
