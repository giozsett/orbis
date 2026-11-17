import { corTema } from '../../utils/tema'
import './compatibilidade.css'

// Cor e frase de carregamento de cada tópico (os ids vêm de backend/data/compatibilidade.json)
export const TOPICOS = {
  amor: { nome: 'Amor', cor: '#ff9ec1', frase: 'Cruzando Vênus, Lua e Sol' },
  amizade: { nome: 'Amizade', cor: '#ffd16a', frase: 'Comparando Sol, Lua e Júpiter' },
  comunicacao: { nome: 'Comunicação', cor: '#9cd7ee', frase: 'Alinhando os dois Mercúrios' },
  quimica: { nome: 'Química', cor: '#ff897d', frase: 'Aproximando Marte e Vênus' },
  trabalho: { nome: 'Trabalho', cor: '#d3b99d', frase: 'Engrenando Saturno e Marte' },
  longo_prazo: { nome: 'Longo prazo', cor: '#c3a6ff', frase: 'Seguindo Saturno e o Nodo Norte' },
}

export const ORDEM_TOPICOS = Object.keys(TOPICOS)

// O tarot não é um tópico com nota, mas tem animação própria e fecha o carregamento
export const TAROT = { nome: 'o tarot da dupla', verbo: 'Abrindo', cor: '#e0b96e', frase: 'Somando as duas matrizes do destino' }
export const ETAPAS = { ...TOPICOS, tarot: TAROT }
export const ORDEM_ETAPAS = Object.keys(ETAPAS)

export const corTopico = (id) => corTema(ETAPAS[id]?.cor || '#a9b8ff')

const INFINITO = 'M60 60C48 40 22 40 22 60C22 80 48 80 60 60C72 40 98 40 98 60C98 80 72 80 60 60Z'
// direções (x, y) dos oito raios da faísca
const RAIOS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)].map((v) => Math.round(v * 1000) / 1000))

const DESENHOS = {
  // coração que bate, com uma onda saindo a cada batida
  amor: (
    <>
      <circle className="cmp-onda" cx="60" cy="62" r="40" />
      <path className="cmp-bater cmp-cheio" d="M60 94C22 68 26 34 46 34C54 34 60 40 60 46C60 40 66 34 74 34C94 34 98 68 60 94Z" />
    </>
  ),
  // dois astros girando em torno do mesmo centro
  amizade: (
    <>
      <circle className="cmp-suave" cx="60" cy="60" r="24" strokeDasharray="3 7" />
      <g className="cmp-girar">
        <circle className="cmp-cheio" cx="36" cy="60" r="10" />
        <circle cx="84" cy="60" r="10" />
        <rect x="26" y="26" width="68" height="68" stroke="none" />
      </g>
      <path className="cmp-piscar cmp-cheio" d="M60 12l2.4 5.6L68 20l-5.6 2.4L60 28l-2.4-5.6L52 20l5.6-2.4Z" />
      <path className="cmp-piscar cmp-cheio" style={{ animationDelay: '0.9s' }} d="M60 92l2.4 5.6L68 100l-5.6 2.4L60 108l-2.4-5.6L52 100l5.6-2.4Z" />
    </>
  ),
  // um fala, o outro responde
  comunicacao: (
    <>
      <circle className="cmp-cheio" cx="18" cy="60" r="7" />
      <circle className="cmp-cheio" cx="102" cy="60" r="7" />
      <path className="cmp-falar" d="M32 50Q39 60 32 70" />
      <path className="cmp-falar" style={{ animationDelay: '0.18s' }} d="M41 43Q52 60 41 77" />
      <path className="cmp-falar" style={{ animationDelay: '1.1s' }} d="M88 50Q81 60 88 70" />
      <path className="cmp-falar" style={{ animationDelay: '1.28s' }} d="M79 43Q68 60 79 77" />
    </>
  ),
  // duas partículas colidem e soltam faísca
  quimica: (
    <>
      <g className="cmp-faisca">
        {RAIOS.map(([x, y]) => (
          <line key={`${x}-${y}`} x1={60 + x * 26} y1={60 + y * 26} x2={60 + x * 38} y2={60 + y * 38} />
        ))}
        <circle cx="60" cy="60" r="38" stroke="none" />
      </g>
      <circle className="cmp-ir cmp-cheio" cx="24" cy="60" r="10" />
      <circle className="cmp-vir" cx="96" cy="60" r="10" />
    </>
  ),
  // duas engrenagens que giram encaixadas
  trabalho: (
    <>
      <g className="cmp-girar">
        <circle cx="42" cy="48" r="19" strokeWidth="8" strokeDasharray="7.46 7.46" strokeLinecap="butt" />
        <circle cx="42" cy="48" r="15" />
        <circle className="cmp-cheio" cx="42" cy="48" r="4" />
      </g>
      <g className="cmp-girar-rev">
        <circle cx="80" cy="76" r="19" strokeWidth="8" strokeDasharray="7.46 7.46" strokeDashoffset="7.46" strokeLinecap="butt" />
        <circle cx="80" cy="76" r="15" />
        <circle className="cmp-cheio" cx="80" cy="76" r="4" />
      </g>
    </>
  ),
  // um cometa percorre o infinito sem parar
  longo_prazo: (
    <>
      <path className="cmp-suave" d={INFINITO} />
      <path className="cmp-cometa" d={INFINITO} pathLength="1" strokeWidth="4" />
    </>
  ),
  // duas cartas: uma espera, a outra vira
  tarot: (
    <>
      <rect className="cmp-suave" x="22" y="26" width="42" height="68" rx="6" />
      <g className="cmp-virar">
        <rect x="56" y="26" width="42" height="68" rx="6" />
        <path className="cmp-cheio" d="M77 46l3.6 9.4L90 59l-9.4 3.6L77 72l-3.6-9.4L64 59l9.4-3.6Z" />
      </g>
    </>
  ),
}

export default function TopicoAnimacao({ topico, className = '' }) {
  return (
    <svg viewBox="0 0 120 120" className={`cmp-anim ${className}`} style={{ '--cmp-cor': corTopico(topico) }} aria-hidden="true">
      {DESENHOS[topico]}
    </svg>
  )
}
