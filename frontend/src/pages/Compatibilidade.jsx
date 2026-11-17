import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/layout/Layout'
import GlassCard from '../components/ui/GlassCard'
import Glifo from '../components/ui/Glifo'
import TituloMoldurado from '../components/ui/TituloMoldurado'
import ArcanoDetalhes from '../components/arcano/ArcanoDetalhes'
import ArcanoIlustracao from '../components/arcano/ArcanoIlustracao'
import CompatibilidadeLoading from '../components/compatibilidade/CompatibilidadeLoading'
import TopicoAnimacao, { corTopico } from '../components/compatibilidade/TopicoAnimacao'
import { PLANETAS, signoPorNome } from '../utils/glifos'
import { ASPECT_VISUALS } from '../utils/mapVisuals'
import { corTema } from '../utils/tema'

const JSON_HEADERS = { Accept: 'application/json' }
const PRINCIPAIS = 4
const decimal = (valor) => Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const comSinal = (valor) => `${valor < 0 ? '−' : '+'}${decimal(valor)}`
const corPontos = (valor) => corTema(valor < 0 ? '#ff897d' : '#87dfd8')
const tituloMapa = (mapa) => mapa.nome?.trim() || 'Mapa sem nome'
const dataCurta = (data) => new Intl.DateTimeFormat('pt-BR').format(new Date(`${data}T00:00:00`))

function ListaMapas({ rotulo, mapas, selecionado, bloqueado, onEscolher }) {
  return (
    <GlassCard className="p-4 md:p-5">
      <h2 className="mb-3 font-label text-[11px] uppercase tracking-[0.22em] text-primary">{rotulo}</h2>
      <div role="radiogroup" aria-label={rotulo} className="flex max-h-80 flex-col gap-2 overflow-y-auto pr-1">
        {mapas.map((mapa) => {
          const ativo = mapa.id === selecionado
          const indisponivel = mapa.id === bloqueado
          const signo = signoPorNome(mapa.resumo?.sol_signo)
          return (
            <button
              key={mapa.id}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={indisponivel}
              onClick={() => onEscolher(mapa.id)}
              className={`flex min-h-[56px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${ativo ? 'border-primary/60 bg-primary/10' : 'border-veu/[0.07] hover:border-veu/20 hover:bg-veu/[0.03]'}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-lg ${ativo ? 'border-primary/50 text-primary' : 'border-veu/10 text-on-surface-variant'}`}>
                {signo ? <Glifo simbolo={signo.simbolo} /> : <span className="material-symbols-outlined text-xl">blur_circular</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-on-surface">{tituloMapa(mapa)}</span>
                <span className="block truncate text-xs text-outline">
                  {mapa.resumo?.sol_signo ? `Sol em ${mapa.resumo.sol_signo} · ` : ''}{dataCurta(mapa.data_nascimento)}
                </span>
              </span>
              {ativo && <span className="material-symbols-outlined text-xl text-primary">check_circle</span>}
            </button>
          )
        })}
      </div>
    </GlassCard>
  )
}

function Ponto({ planeta }) {
  const visual = PLANETAS[planeta]
  if (!visual) return <span className="font-dados text-xs text-on-surface-variant">AC</span>
  return <Glifo simbolo={visual.simbolo} className="text-lg" style={{ color: visual.cor }} />
}

function Contato({ contato, nomes }) {
  const aspecto = ASPECT_VISUALS[contato.tipo]
  return (
    <li className="border-t border-veu/[0.06] py-3.5 first:border-t-0">
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 items-center gap-1.5">
          <Ponto planeta={contato.planeta_a} />
          <span className="text-base" style={{ color: aspecto?.color }}>{aspecto?.symbol}</span>
          <Ponto planeta={contato.planeta_b} />
        </span>
        <p className="min-w-0 flex-1 text-sm text-on-surface">
          {contato.planeta_a} de {nomes.a} em {contato.tipo} com {contato.planeta_b} de {nomes.b}
        </p>
        <span className="shrink-0 font-dados text-base" style={{ color: corPontos(contato.pontos) }}>{comSinal(contato.pontos)}</span>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-on-surface-variant">{contato.texto}</p>
      <p className="mt-1.5 font-dados text-[11px] text-outline">
        peso {contato.peso} × força {Math.round(contato.forca * 100)}% × natureza {comSinal(contato.natureza)} · orbe {decimal(contato.orbe)}°
      </p>
    </li>
  )
}

function Metodo({ metodo }) {
  const passos = [
    ['Cruzamos os mapas', 'Cada planeta de um mapa é comparado com cada planeta do outro, procurando os ângulos (aspectos) da tabela ao lado.'],
    ['Cada par tem um peso', 'O peso muda conforme o tópico: Vênus com Marte vale 14 pontos no amor, Mercúrio com Mercúrio vale 16 na comunicação.'],
    ['Exatidão dá força', `Ângulo exato vale 100% do peso. Quanto mais longe do exato, menos força, até ${Math.round(metodo.forca_minima * 100)}% no limite do orbe.`],
    ['Somar ou subtrair', 'Aspectos harmônicos somam e os tensos subtraem, sempre na conta peso × força × natureza.'],
    ['Casas do outro', 'Quando um planeta de um cai numa casa-chave do outro (Vênus na Casa 7, por exemplo), o tópico ganha de 3 a 5 pontos fixos.'],
    ['Nota final', 'A nota do tópico é a base (50) mais os pontos de aspectos e casas, entre 0 e 100. A nota geral é a média dos seis tópicos.'],
  ]
  return (
    <GlassCard className="p-5 md:p-7">
      <h2 className="font-headline text-2xl">Como a nota é calculada</h2>
      <p className="mt-1 font-dados text-xs text-outline">pontos de um aspecto = peso × força × natureza</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <ol className="grid gap-4 sm:grid-cols-2">
          {passos.map(([titulo, texto], indice) => (
            <li key={titulo} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 font-dados text-xs text-primary">{indice + 1}</span>
              <div>
                <h3 className="text-sm font-semibold text-on-surface">{titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{texto}</p>
              </div>
            </li>
          ))}
        </ol>
        <table className="h-fit text-left text-sm">
          <thead>
            <tr className="font-label text-[10px] uppercase tracking-[0.16em] text-outline">
              <th className="pb-2 pr-5 font-normal">Aspecto</th>
              <th className="pb-2 pr-5 font-normal">Orbe</th>
              <th className="pb-2 font-normal">Natureza</th>
            </tr>
          </thead>
          <tbody>
            {metodo.aspectos.map((aspecto) => (
              <tr key={aspecto.tipo} className="border-t border-veu/[0.06]">
                <td className="py-2 pr-5">
                  <span className="mr-2" style={{ color: ASPECT_VISUALS[aspecto.tipo]?.color }}>{ASPECT_VISUALS[aspecto.tipo]?.symbol}</span>
                  {aspecto.tipo} <span className="text-outline">{aspecto.angulo}°</span>
                </td>
                <td className="py-2 pr-5 font-dados text-on-surface-variant">±{aspecto.orbe}°</td>
                <td className="py-2 font-dados" style={{ color: corPontos(aspecto.natureza) }}>{comSinal(aspecto.natureza)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-outline">
        Na química a tensão também soma e a base é 30. O tarot da dupla não entra na nota. Pesos e orbes são uma escolha do Orbis: não existe fórmula oficial de compatibilidade na astrologia, então leia a nota como um retrato simbólico, não como veredito.
      </p>
    </GlassCard>
  )
}

// Leitura à parte, pela data de nascimento: não entra na nota astrológica.
function TarotDupla({ tarot, nomes }) {
  const [aberto, setAberto] = useState(null)
  if (!tarot) return null
  const cartas = [
    [`Arcano de ${nomes.a}`, tarot.pessoal_a, 'Soma da data de nascimento'],
    [`Arcano de ${nomes.b}`, tarot.pessoal_b, 'Soma da data de nascimento'],
    ['Arcano da relação', tarot.relacao, 'Soma dos dois arcanos pessoais'],
    ['Essência da dupla', tarot.essencia, 'Centro da matriz somada'],
    ['Canal do amor', tarot.amor, 'Como o afeto circula entre os dois'],
    ['Canal do dinheiro', tarot.dinheiro, 'Como a dupla lida com recursos'],
  ]
  return (
    <GlassCard className="p-5 md:p-7">
      <div className="flex items-center gap-4">
        <TopicoAnimacao topico="tarot" className="h-14 w-14 shrink-0" />
        <div>
          <h2 className="font-headline text-2xl">Tarot da dupla</h2>
          <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
            Somamos dia, mês e ano das duas matrizes do destino e montamos uma matriz só, a da relação. Toque em uma carta para ler o arcano.
          </p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 orbis-cascata">
        {cartas.map(([rotulo, numero, explicacao]) => {
          const arcano = tarot.catalogo[numero]
          const cor = corTema(arcano.cores?.[0])
          return (
            <button key={rotulo} type="button" onClick={() => setAberto(arcano)} className="group flex flex-col items-center rounded-2xl border border-veu/[0.07] p-3 text-center transition-colors hover:border-veu/20 hover:bg-veu/[0.03]">
              <span className="block h-36 w-[5.5rem] transition-transform duration-300 group-hover:-translate-y-1"><ArcanoIlustracao arcano={arcano} compacta /></span>
              <span className="mt-3 font-label text-[10px] uppercase tracking-[0.16em]" style={{ color: cor }}>{rotulo}</span>
              <span className="mt-1 font-headline text-base leading-tight text-on-surface">{arcano.numero} · {arcano.nome}</span>
              <span className="mt-1 text-xs text-outline">{explicacao}</span>
            </button>
          )
        })}
      </div>
      {tarot.em_comum.length > 0 && (
        <p className="mt-5 text-sm leading-relaxed text-on-surface-variant">
          <span className="text-on-surface">Arcanos em comum:</span>{' '}
          {tarot.em_comum.map((numero, indice) => (
            <span key={numero}>
              {indice > 0 && ', '}
              <button type="button" onClick={() => setAberto(tarot.catalogo[numero])} className="text-primary hover:underline">{numero} · {tarot.catalogo[numero].nome}</button>
            </span>
          ))}
          . Eles aparecem nos pontos principais das matrizes dos dois e indicam temas de vida compartilhados.
        </p>
      )}
      <p className="mt-4 text-xs text-outline">Leitura simbólica do tarot, independente do cálculo astrológico: não altera as notas acima.</p>
      <ArcanoDetalhes arcano={aberto} aberto={Boolean(aberto)} onFechar={() => setAberto(null)} />
    </GlassCard>
  )
}

function Resultado({ resultado, onRecomecar }) {
  const [aberto, setAberto] = useState(resultado.topicos[0].id)
  const [verTodos, setVerTodos] = useState(false)
  const topico = resultado.topicos.find((item) => item.id === aberto)
  const nomes = { a: resultado.mapas.a.nome, b: resultado.mapas.b.nome }
  const { geral } = resultado
  // os contatos chegam ordenados por impacto: os primeiros explicam quase toda a nota
  const contatos = verTodos ? topico.aspectos : topico.aspectos.slice(0, PRINCIPAIS)

  return (
    <div className="space-y-6 md:space-y-8">
      <GlassCard className="flex flex-col items-center gap-6 p-6 text-center md:flex-row md:gap-10 md:p-9 md:text-left motion-safe:animate-orbis-swap">
        <div className="relative h-36 w-36 shrink-0 md:h-44 md:w-44">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="6" className="stroke-veu/10" />
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="6" strokeLinecap="round" pathLength="1" className="cmp-anel stroke-primary" style={{ '--cmp-nota': geral.nota / 100, strokeDasharray: `${geral.nota / 100} 1` }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-headline text-5xl leading-none text-on-surface md:text-6xl">{geral.nota}</span>
            <span className="mt-1 font-dados text-[11px] text-outline">de 100</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-label text-[11px] uppercase tracking-[0.24em] text-primary">Compatibilidade geral · {geral.faixa}</p>
          <h2 className="mt-2 break-words font-headline text-3xl leading-tight md:text-4xl">
            {nomes.a} <span className="text-outline">×</span> {nomes.b}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
            Média das seis notas abaixo. Toque em um tópico para ver quais contatos entre os mapas somaram ou tiraram pontos.
          </p>
          <button type="button" onClick={onRecomecar} className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-veu/15 px-5 text-sm text-on-surface transition-colors hover:bg-veu/5">
            <span className="material-symbols-outlined text-lg">swap_horiz</span>
            Comparar outros mapas
          </button>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-6 orbis-cascata">
        {resultado.topicos.map((item) => {
          const ativo = item.id === aberto
          const cor = corTopico(item.id)
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={ativo}
              onClick={() => { setAberto(item.id); setVerTodos(false) }}
              className={`glass-card flex flex-col items-start rounded-2xl p-4 text-left transition-all duration-300 lg:hover:-translate-y-1`}
              style={ativo ? { borderColor: `${cor}99`, boxShadow: `0 0 28px ${cor}22` } : undefined}
            >
              <TopicoAnimacao topico={item.id} className="h-12 w-12" />
              <span className="mt-3 text-sm text-on-surface-variant">{item.nome}</span>
              <span className="font-headline text-3xl leading-tight text-on-surface">{item.nota}</span>
              <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-veu/10">
                <span className="cmp-barra block h-full rounded-full" style={{ width: `${item.nota}%`, backgroundColor: cor }} />
              </span>
              <span className="mt-2 text-xs" style={{ color: cor }}>{item.faixa}</span>
            </button>
          )
        })}
      </div>

      <GlassCard key={topico.id} className="p-5 md:p-7 motion-safe:animate-orbis-swap">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <TopicoAnimacao topico={topico.id} className="h-24 w-24 shrink-0 self-center sm:self-auto" />
          <div className="min-w-0 flex-1">
            <p className="font-label text-[11px] uppercase tracking-[0.22em]" style={{ color: corTopico(topico.id) }}>{topico.faixa}</p>
            <h2 className="mt-1 font-headline text-3xl">{topico.nome} · {topico.nota}</h2>
            <p className="mt-2 text-base leading-relaxed text-on-surface">{topico.resumo}</p>
            <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{topico.o_que_conta}</p>
          </div>
        </div>

        <p className="mt-5 rounded-xl border border-veu/[0.07] bg-surface-container-low/50 px-4 py-3 font-dados text-sm text-on-surface-variant">
          base {topico.base}{' '}
          <span style={{ color: corPontos(topico.soma_aspectos) }}>{topico.soma_aspectos < 0 ? '−' : '+'} {decimal(topico.soma_aspectos)}</span> dos aspectos{' '}
          <span style={{ color: corPontos(1) }}>+ {decimal(topico.soma_casas)}</span> das casas = <span className="text-on-surface">{topico.nota}</span>
        </p>

        <h3 className="mt-6 font-label text-[11px] uppercase tracking-[0.22em] text-outline">Aspectos entre os planetas</h3>
        {topico.aspectos.length > 0 ? (
          <ul className="mt-1">
            {contatos.map((contato) => (
              <Contato key={`${contato.planeta_a}-${contato.planeta_b}`} contato={contato} nomes={nomes} />
            ))}
            {topico.aspectos.length > PRINCIPAIS && (
              <li className="border-t border-veu/[0.06] pt-3">
                <button type="button" onClick={() => setVerTodos((atual) => !atual)} className="min-h-[44px] text-sm text-primary hover:underline">
                  {verTodos ? 'Mostrar só os principais' : `Ver os ${topico.aspectos.length} contatos`}
                </button>
              </li>
            )}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-on-surface-variant">Nenhum aspecto entre os mapas neste tópico.</p>
        )}

        <h3 className="mt-6 font-label text-[11px] uppercase tracking-[0.22em] text-outline">Planetas nas casas do outro</h3>
        {topico.casas.length > 0 ? (
          <ul className="mt-1">
            {topico.casas.map((achado) => (
              <li key={`${achado.de}-${achado.planeta}-${achado.casa}`} className="flex items-center gap-3 border-t border-veu/[0.06] py-3 first:border-t-0">
                <span className="flex w-14 shrink-0 items-center gap-1.5">
                  <Ponto planeta={achado.planeta} />
                  <span className="font-dados text-xs text-on-surface-variant">C{achado.casa}</span>
                </span>
                <p className="min-w-0 flex-1 text-sm leading-relaxed text-on-surface-variant">{achado.texto}</p>
                <span className="shrink-0 font-dados text-base" style={{ color: corPontos(achado.pontos) }}>{comSinal(achado.pontos)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-on-surface-variant">Nenhum planeta de um caiu nas casas-chave do outro neste tópico.</p>
        )}
      </GlassCard>

      <TarotDupla tarot={resultado.tarot} nomes={nomes} />

      <Metodo metodo={resultado.metodo} />
    </div>
  )
}

export default function Compatibilidade() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const consultaA = Number(params.get('a')) || null
  const consultaB = Number(params.get('b')) || null
  const comparando = Boolean(consultaA && consultaB)

  const [mapas, setMapas] = useState(null)
  const [idA, setIdA] = useState(consultaA)
  const [idB, setIdB] = useState(consultaB)
  const [resultado, setResultado] = useState(null)
  const [animacaoFeita, setAnimacaoFeita] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    fetch('/mapas', { credentials: 'include', headers: JSON_HEADERS })
      .then(async (response) => {
        if (response.status === 401) { navigate('/login', { replace: true }); return }
        const dados = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível carregar seus mapas.')
        setMapas(dados.mapas || [])
      })
      .catch((error) => setErro(error.message))
  }, [navigate])

  // A comparação em andamento mora na URL (?a=1&b=2): dá para recarregar e compartilhar o link
  useEffect(() => {
    if (!comparando) return undefined
    const controller = new AbortController()
    setResultado(null)
    setAnimacaoFeita(false)
    setErro('')
    fetch(`/mapas/compatibilidade?a=${consultaA}&b=${consultaB}`, { credentials: 'include', headers: JSON_HEADERS, signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) { navigate('/login', { replace: true }); return }
        const dados = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(dados.erro || 'Não foi possível calcular a compatibilidade.')
        setResultado(dados)
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setErro(error.message)
        setParams({}, { replace: true })
      })
    return () => controller.abort()
  }, [comparando, consultaA, consultaB, navigate, setParams])

  const concluirAnimacao = useCallback(() => setAnimacaoFeita(true), [])
  const recomecar = () => setParams({})
  const nomeDe = (id) => {
    const mapa = mapas?.find((item) => item.id === id)
    return mapa ? tituloMapa(mapa) : ''
  }

  const pronto = comparando && resultado && animacaoFeita && resultado.mapas.a.id === consultaA && resultado.mapas.b.id === consultaB

  return (
    <Layout showSidebar={false}>
      <div className="px-4 py-6 xs:px-5 md:px-12 md:py-14">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6 md:mb-10">
            <p className="mb-4 font-label text-[11px] uppercase tracking-[0.32em] text-primary sm:text-xs">Sinastria</p>
            <TituloMoldurado>Compatibilidade</TituloMoldurado>
            <p className="mt-4 max-w-2xl text-sm leading-[1.7] text-on-surface-variant md:text-base">
              Escolha dois mapas e veja como eles se encontram no amor, na amizade, na conversa, na química, no trabalho e no longo prazo.
            </p>
          </header>

          {erro && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-error/20 bg-error/10 p-4 text-error" role="alert">
              <span className="material-symbols-outlined">error</span>
              {erro}
            </div>
          )}

          {pronto && <Resultado key={`${consultaA}-${consultaB}`} resultado={resultado} onRecomecar={recomecar} />}

          {comparando && !pronto && (
            <CompatibilidadeLoading key={`${consultaA}-${consultaB}`} nomeA={nomeDe(consultaA)} nomeB={nomeDe(consultaB)} onFim={concluirAnimacao} />
          )}

          {!comparando && mapas === null && !erro && (
            <div className="flex items-center gap-3 py-16 text-outline">
              <span className="material-symbols-outlined animate-spin">progress_activity</span>
              Carregando seus mapas…
            </div>
          )}

          {!comparando && mapas && mapas.length < 2 && (
            <GlassCard className="p-6 text-center md:p-10">
              <span className="material-symbols-outlined text-6xl text-primary/40">group_add</span>
              <h2 className="mt-4 font-headline text-2xl">São necessários dois mapas</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-on-surface-variant">
                Cadastre o mapa da outra pessoa para comparar com o seu.
              </p>
              <Link to="/criar-mapa" className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-primary px-6 font-label text-sm text-on-primary">
                <span className="material-symbols-outlined">add_circle</span>
                Criar outro mapa
              </Link>
            </GlassCard>
          )}

          {!comparando && mapas && mapas.length >= 2 && (
            <div className="motion-safe:animate-orbis-swap">
              <div className="grid gap-4 md:grid-cols-2 md:gap-6">
                <ListaMapas rotulo="Primeiro mapa" mapas={mapas} selecionado={idA} bloqueado={idB} onEscolher={setIdA} />
                <ListaMapas rotulo="Segundo mapa" mapas={mapas} selecionado={idB} bloqueado={idA} onEscolher={setIdB} />
              </div>
              <div className="mt-6 flex flex-col items-center gap-3">
                <button
                  type="button"
                  disabled={!idA || !idB || idA === idB}
                  onClick={() => setParams({ a: String(idA), b: String(idB) })}
                  className="flex min-h-[52px] items-center gap-2 rounded-full bg-primary px-8 font-label text-sm text-on-primary transition-all hover:shadow-[0_0_24px_rgb(var(--c-primary)/0.25)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none"
                >
                  <span className="material-symbols-outlined">favorite</span>
                  Calcular compatibilidade
                </button>
                <p className="text-xs text-outline">O cálculo é feito aqui no Orbis, a partir das posições já salvas nos dois mapas.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
