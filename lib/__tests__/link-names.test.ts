import { describe, expect, it } from 'vitest'
import { canonicalLinkLabel, LINK_NAMES, linkNameSuggestions } from '../game'

describe('linkNameSuggestions', () => {
  it('sin links sugiere los nombres de referencia', () => {
    expect(linkNameSuggestions([], [])).toEqual(LINK_NAMES)
  })

  it('pone primero los usados, más repetidos arriba, sin duplicar por mayúsculas', () => {
    const clients = [{ links: [{ label: 'Discord', url: 'a' }, { label: 'slack', url: 'b' }] }, { links: [{ label: 'Discord ', url: 'c' }] }]
    const projects = [{ links: [{ label: '', url: 'd' }] }, {}]
    const out = linkNameSuggestions(clients, projects)
    expect(out.slice(0, 2)).toEqual(['Discord', 'slack'])
    expect(out.filter((n) => n.toLowerCase() === 'slack')).toHaveLength(1)
    expect(out).toContain('Manual')
  })
})

describe('canonicalLinkLabel', () => {
  it('usa el nombre de la lista si coincide', () => {
    expect(canonicalLinkLabel('  slack ', ['Slack'])).toBe('Slack')
    expect(canonicalLinkLabel('Doc  de la reunión', LINK_NAMES)).toBe('Doc de la reunión')
  })
  it('deja el nombre nuevo como está, prolijo', () => {
    expect(canonicalLinkLabel(' Mi  link ', LINK_NAMES)).toBe('Mi link')
  })
})
