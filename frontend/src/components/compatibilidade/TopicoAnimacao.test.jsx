import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import TopicoAnimacao, { ORDEM_TOPICOS, TOPICOS } from './TopicoAnimacao'

describe('TopicoAnimacao', () => {
  it('tem um desenho próprio para cada tópico do cálculo', () => {
    expect(ORDEM_TOPICOS).toEqual(['amor', 'amizade', 'comunicacao', 'quimica', 'trabalho', 'longo_prazo'])
    const desenhos = ORDEM_TOPICOS.map((topico) => renderToStaticMarkup(<TopicoAnimacao topico={topico} />))
    expect(new Set(desenhos).size).toBe(ORDEM_TOPICOS.length)
    desenhos.forEach((html) => expect(html).toMatch(/<(path|circle)/))
    ORDEM_TOPICOS.forEach((topico) => expect(TOPICOS[topico].frase).toBeTruthy())
  })
})
