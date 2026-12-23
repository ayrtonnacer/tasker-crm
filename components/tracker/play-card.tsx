'use client'

import { Check, ChevronRight, Play } from 'lucide-react'
import { ChestIcon, GemIcon } from '@/components/tracker/game-icons'
import type { Quest } from '@/lib/loot'
import type { Chest } from '@/lib/season'

type Props = {
  /** Lo que se ofrece empezar. Sin tarea, el botón lleva a elegir una. `null` = no mostrar el botón (ya hay una en curso). */
  task: { text: string; meta: string } | undefined | null
  onStart: () => void
  onDone: () => void
  quests: Quest[]
  onMissions: () => void
  chests: Chest[]
  onOpenChest: (c: Chest) => void
}

/** Lo primero de Inicio: un solo botón grande para arrancar, las misiones de hoy y el cofre si hay uno para abrir. */
export function PlayCard({ task, onStart, onDone, quests, onMissions, chests, onOpenChest }: Props) {
  const done = quests.filter((q) => q.done).length
  const next = quests.find((q) => !q.done)
  return (
    <section className="play-card" aria-label="Empezar">
      {task !== null && (
        <div className="play-row">
          <button className="play-big" onClick={onStart}>
            <span className="play-big-ico"><Play /></span>
            <span className="play-big-text"><b>{task ? 'Empezar' : 'Elegí qué hacer'}</b><span>{task ? task.text : 'Anotá una tarea y arrancá'}</span>{task?.meta && <small>{task.meta}</small>}</span>
          </button>
          {task && <button className="icon-button play-done" onClick={onDone} aria-label={`Marcar “${task.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>}
        </div>
      )}
      {(quests.length > 0 || chests.length > 0) && <div className="play-extras">
        {quests.length > 0 && <button className="play-missions" onClick={onMissions}>
          <span className="play-dots" aria-hidden="true">{quests.map((q) => <i key={q.key} className={q.done ? 'on' : ''}>{q.done ? <Check /> : <GemIcon size={16} />}</i>)}</span>
          <span><b>Misiones {done}/{quests.length}</b><small>{next ? next.label : 'Las 3 de hoy, listas'}</small></span>
          <ChevronRight />
        </button>}
        {chests.length > 0 && <button className="play-chest" onClick={() => onOpenChest(chests[0])} aria-label={`Abrir el cofre de la semana: ${chests[0].gems} gemas`}>
          <ChestIcon size={40} idle /><small>Abrir +{chests[0].gems}</small>
        </button>}
      </div>}
    </section>
  )
}
