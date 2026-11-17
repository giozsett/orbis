import { useEffect, useState } from 'react'
import TopicoAnimacao, { ETAPAS, ORDEM_ETAPAS, corTopico } from './TopicoAnimacao'

const semMovimento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Passa pelos tópicos e pelo tarot, cada qual com a sua animação, e avisa quando termina.
export default function CompatibilidadeLoading({ nomeA, nomeB, onFim, duracao = 850 }) {
  const [etapa, setEtapa] = useState(0)
  const topico = ORDEM_ETAPAS[Math.min(etapa, ORDEM_ETAPAS.length - 1)]

  useEffect(() => {
    if (etapa >= ORDEM_ETAPAS.length) {
      onFim?.()
      return undefined
    }
    const espera = window.setTimeout(() => setEtapa((atual) => atual + 1), semMovimento() ? 300 : duracao)
    return () => window.clearTimeout(espera)
  }, [etapa, duracao, onFim])

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-7 py-10 text-center" role="status" aria-live="polite">
      {nomeA && nomeB && (
        <p className="font-headline text-xl text-on-surface md:text-2xl">
          {nomeA} <span className="px-1 text-outline">×</span> {nomeB}
        </p>
      )}
      <div className="relative flex h-44 w-44 items-center justify-center md:h-52 md:w-52">
        <div className="absolute inset-[12%] rounded-full blur-[48px] transition-colors duration-500 motion-safe:animate-orbis-twinkle" style={{ backgroundColor: `${corTopico(topico)}40` }} />
        <TopicoAnimacao key={topico} topico={topico} className="relative h-full w-full motion-safe:animate-orbis-swap" />
      </div>
      <div key={topico} className="motion-safe:animate-orbis-swap">
        <p className="font-label text-xs uppercase tracking-[0.24em]" style={{ color: corTopico(topico) }}>{ETAPAS[topico].verbo || 'Medindo'} {ETAPAS[topico].nome}</p>
        <p className="mt-2 text-sm text-on-surface-variant">{ETAPAS[topico].frase}</p>
      </div>
      <div className="flex gap-2" aria-hidden="true">
        {ORDEM_ETAPAS.map((id, indice) => (
          <span
            key={id}
            className="h-1.5 w-5 rounded-full transition-colors duration-300"
            style={{ backgroundColor: indice <= etapa ? corTopico(id) : 'rgb(var(--c-veu) / 0.12)' }}
          />
        ))}
      </div>
    </div>
  )
}
