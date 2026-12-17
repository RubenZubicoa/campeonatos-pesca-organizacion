import { useEffect, useState, type FormEvent } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  actualizarAperturaParticipante,
  actualizarCaptura,
  ApiError,
  crearCaptura,
  crearCapturaPequena,
  listarCapturas,
  listarCapturasPequenas,
  listarMangas,
  listarParticipantes,
  quitarCaptura,
  quitarCapturaPequena,
} from '../api'
import type { Captura, CapturaPequena } from '../data/capturas'
import type { Manga } from '../data/mangas'
import type { Participante } from '../data/participantes'
import type { ContextoCampeonato } from './CampeonatoLayout'
import './Mangas.css'

type Borrador = { longitud: string; fechaHora: string }
type Alta = { longitud: string; fechaHora: string }
type Apertura = { abierta: boolean; openAt: string; closeAt: string }

const altaVacia: Alta = { longitud: '', fechaHora: '' }

export function EditarParticipante() {
  const { campeonatoId = '', mangaId = '', participanteId = '' } = useParams()
  const { campeonato } = useOutletContext<ContextoCampeonato>()
  const consulta = `${campeonatoId}:${mangaId}:${participanteId}`
  const [consultaCargada, setConsultaCargada] = useState(consulta)
  const [cargando, setCargando] = useState(true)
  const [manga, setManga] = useState<Manga | null>(null)
  const [participante, setParticipante] = useState<Participante | null>(null)
  const [apertura, setApertura] = useState<Apertura>({ abierta: true, openAt: '', closeAt: '' })
  const [capturas, setCapturas] = useState<Captura[]>([])
  const [pequenas, setPequenas] = useState<CapturaPequena[]>([])
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({})
  const [altaNormal, setAltaNormal] = useState(altaVacia)
  const [guardando, setGuardando] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [avisoT, setAvisoT] = useState('')

  if (consultaCargada !== consulta) {
    setConsultaCargada(consulta)
    setCargando(true)
    setError('')
    setAviso('')
    setAvisoT('')
  }

  useEffect(() => {
    let activo = true
    Promise.allSettled([
      listarMangas(campeonatoId),
      listarParticipantes(campeonatoId),
      listarCapturas(campeonatoId, { mangaId, participanteId }),
      listarCapturasPequenas(campeonatoId, { mangaId, participanteId }),
    ]).then((resultados) => {
      if (!activo) return
      const [mangasR, inscritosR, capturasR, pequenasR] = resultados
      if (mangasR.status === 'rejected' || inscritosR.status === 'rejected') {
        const causa = mangasR.status === 'rejected' ? mangasR.reason : inscritosR.status === 'rejected' ? inscritosR.reason : null
        setError(mensajeDe(causa, 'No se ha podido cargar la manga.'))
        setCargando(false)
        return
      }
      const encontrada = mangasR.value.find((item) => item.id === mangaId) ?? null
      const asignacion = encontrada?.asignaciones.find((item) => item.participanteId === participanteId)
      const persona = inscritosR.value.find((item) => item.id === participanteId) ?? null
      const capturasCargadas = capturasR.status === 'fulfilled' ? capturasR.value : []
      const pequenasCargadas = pequenasR.status === 'fulfilled' ? pequenasR.value : []
      setManga(encontrada)
      setParticipante(persona)
      setApertura(aperturaDe(asignacion))
      setCapturas(capturasCargadas)
      setPequenas(pequenasCargadas)
      setBorradores(Object.fromEntries(capturasCargadas.map((captura) => [captura.id, borradorDe(captura)])))
      if (!encontrada || !asignacion || !persona) {
        setError('Ese participante no está en esta manga.')
      } else if (capturasR.status === 'rejected') {
        setError(mensajeDe(capturasR.reason, 'No se han podido cargar las capturas.'))
      } else {
        setError('')
      }
      setAvisoT(
        pequenasR.status === 'rejected'
          ? 'Las capturas T no están disponibles en el servidor publicado. Hay que desplegar la API para guardarlas.'
          : '',
      )
      setCargando(false)
    })
    return () => {
      activo = false
    }
  }, [campeonatoId, mangaId, participanteId])

  function cambiarApertura<K extends keyof Apertura>(campo: K, valor: Apertura[K]) {
    setApertura((actual) => ({ ...actual, [campo]: valor }))
    setError('')
    setAviso('')
  }

  async function guardarApertura(evento: FormEvent) {
    evento.preventDefault()
    if (!manga) return
    const asignacion = manga.asignaciones.find((item) => item.participanteId === participanteId)
    const cambios = cambiosDeApertura(asignacion, apertura)
    if (!cambios.ok) {
      setError(cambios.error)
      setAviso('')
      return
    }
    if (Object.keys(cambios.cambios).length === 0) {
      setAviso('No hay cambios.')
      setError('')
      return
    }
    setGuardando('apertura')
    try {
      const actualizada = await actualizarAperturaParticipante(campeonatoId, manga.id, {
        participanteId,
        ...cambios.cambios,
      })
      setManga(actualizada)
      const siguiente = actualizada.asignaciones.find((item) => item.participanteId === participanteId)
      setApertura(aperturaDe(siguiente))
      setError('')
      setAviso(apertura.abierta ? 'Manga abierta para este participante.' : 'Manga cerrada para este participante.')
    } catch (causa: unknown) {
      setAviso('')
      setError(causa instanceof Error ? causa.message : 'No se ha podido guardar la apertura.')
    } finally {
      setGuardando('')
    }
  }

  async function registrar(evento: FormEvent) {
    evento.preventDefault()
    const longitud = Number(altaNormal.longitud.replace(',', '.'))
    if (!altaNormal.fechaHora || !Number.isFinite(longitud) || longitud <= 0) {
      setError('Indica la longitud y la fecha y hora.')
      setAviso('')
      return
    }
    if (campeonato.medidaMinima > 0 && longitud < campeonato.medidaMinima) {
      setError('Por debajo de la medida mínima se añade como captura T, sin centímetros.')
      setAviso('')
      return
    }
    setGuardando('alta')
    try {
      const creada = await crearCaptura(campeonatoId, {
        participanteId,
        mangaId,
        longitud,
        fechaHora: altaNormal.fechaHora,
      })
      setCapturas((actual) => [...actual, creada].sort(porFecha))
      setBorradores((actual) => ({ ...actual, [creada.id]: borradorDe(creada) }))
      setAltaNormal(altaVacia)
      setError('')
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido registrar la captura.')
    } finally {
      setGuardando('')
    }
  }

  async function registrarPequena() {
    setGuardando('alta-t')
    setError('')
    setAviso('')
    try {
      const creada = await crearCapturaPequena(campeonatoId, {
        participanteId,
        mangaId,
        fechaHora: ahoraLocal(),
      })
      setPequenas((actual) => [...actual, creada].sort(porFecha))
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido registrar la captura T.')
    } finally {
      setGuardando('')
    }
  }

  function editarBorrador(id: string, campo: keyof Borrador, valor: string) {
    setBorradores((actual) => ({
      ...actual,
      [id]: { ...(actual[id] ?? { longitud: '', fechaHora: '' }), [campo]: valor },
    }))
  }

  async function guardarCaptura(captura: Captura) {
    const borrador = borradores[captura.id] ?? borradorDe(captura)
    const longitud = Number(borrador.longitud.replace(',', '.'))
    if (!borrador.fechaHora || !Number.isFinite(longitud) || longitud <= 0) {
      setError('Indica una longitud en centímetros y la fecha y hora.')
      return
    }
    if (campeonato.medidaMinima > 0 && longitud < campeonato.medidaMinima) {
      setError('Por debajo de la medida mínima se registra como captura T.')
      return
    }
    if (longitud === captura.longitud && borrador.fechaHora === recortarFecha(captura.fechaHora)) return
    setGuardando(captura.id)
    try {
      const actualizada = await actualizarCaptura(campeonatoId, captura.id, { longitud, fechaHora: borrador.fechaHora })
      setCapturas((actual) => actual.map((item) => (item.id === captura.id ? actualizada : item)))
      setBorradores((actual) => ({ ...actual, [actualizada.id]: borradorDe(actualizada) }))
      setError('')
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido actualizar la captura.')
    } finally {
      setGuardando('')
    }
  }

  async function quitar(id: string, pequena: boolean) {
    setGuardando(id)
    try {
      if (pequena) {
        await quitarCapturaPequena(campeonatoId, id)
        setPequenas((actual) => actual.filter((captura) => captura.id !== id))
      } else {
        await quitarCaptura(campeonatoId, id)
        setCapturas((actual) => actual.filter((captura) => captura.id !== id))
      }
      setError('')
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido quitar la captura.')
    } finally {
      setGuardando('')
    }
  }

  if (cargando) return <p className="mangas__vacio">Cargando las capturas…</p>
  if (!manga || !participante) return <p className="mangas__error">{error || 'Ese participante no está en esta manga.'}</p>

  return (
    <div className="mangas editar-manga">
      <Link className="editar-manga__volver" to={`/campeonatos/${campeonatoId}/mangas`}>
        Volver a las mangas
      </Link>
      <form className="mangas__form" onSubmit={guardarApertura}>
        <h2>{participante.nombre}</h2>
        <p>{manga.nombre}</p>
        <label className={`editar-manga__abierta${apertura.abierta ? ' is-on' : ''}`}>
          <span>
            <strong>Manga abierta</strong>
            <em>
              {apertura.abierta
                ? 'Este participante puede registrar capturas en la app.'
                : 'Para este participante la manga está cerrada.'}
            </em>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={apertura.abierta}
            onChange={(event) => cambiarApertura('abierta', event.target.checked)}
          />
          <span className="editar-manga__interruptor" aria-hidden="true" />
        </label>
        <label>
          Hora de apertura
          <input
            type="datetime-local"
            value={apertura.openAt}
            onChange={(event) => cambiarApertura('openAt', event.target.value)}
          />
        </label>
        {!apertura.abierta && (
          <label>
            Hora de cierre
            <input
              type="datetime-local"
              value={apertura.closeAt}
              onChange={(event) => cambiarApertura('closeAt', event.target.value)}
            />
          </label>
        )}
        {aviso && <p className="editar-manga__aviso">{aviso}</p>}
        <button type="submit" disabled={guardando === 'apertura'}>
          {guardando === 'apertura' ? 'Guardando…' : 'Guardar apertura'}
        </button>
      </form>
      {error && <p className="mangas__error">{error}</p>}

      <ListaCapturas
        titulo="Capturas"
        nota="Cada una vale su medida al cubo más 300."
        capturas={capturas}
        borradores={borradores}
        alta={altaNormal}
        guardando={guardando}
        onAlta={(campo, valor) => setAltaNormal((actual) => ({ ...actual, [campo]: valor }))}
        onRegistrar={registrar}
        onEditar={editarBorrador}
        onGuardar={guardarCaptura}
        onQuitar={(id) => quitar(id, false)}
      />
      {avisoT && <p className="mangas__error">{avisoT}</p>}
      <section className="editar-manga__bloque">
        <h2>Capturas T</h2>
        <p>Cada T suma {campeonato.puntosT} puntos. Se añade sin medida.</p>
        <button type="button" onClick={() => void registrarPequena()} disabled={guardando === 'alta-t'}>
          {guardando === 'alta-t' ? 'Añadiendo…' : 'Añadir captura T'}
        </button>
        {pequenas.length === 0 ? (
          <p className="mangas__vacio">Todavía no hay capturas T.</p>
        ) : (
          <ul className="editar-manga__lista">
            {pequenas.map((captura) => (
              <li key={captura.id} className="editar-manga__t">
                <span>T · {captura.fechaHora.replace('T', ' ')}</span>
                <button
                  type="button"
                  className="mangas__quitar"
                  onClick={() => void quitar(captura.id, true)}
                  disabled={guardando === captura.id}
                >
                  {guardando === captura.id ? 'Quitando…' : 'Quitar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function ListaCapturas({
  titulo,
  nota,
  capturas,
  borradores,
  alta,
  guardando,
  onAlta,
  onRegistrar,
  onEditar,
  onGuardar,
  onQuitar,
}: {
  titulo: string
  nota: string
  capturas: Captura[]
  borradores: Record<string, Borrador>
  alta: Alta
  guardando: string
  onAlta: (campo: keyof Alta, valor: string) => void
  onRegistrar: (evento: FormEvent) => void
  onEditar: (id: string, campo: keyof Borrador, valor: string) => void
  onGuardar: (captura: Captura) => void
  onQuitar: (id: string) => void
}) {
  return (
    <section className="editar-manga__bloque">
      <h2>{titulo}</h2>
      <p>{nota}</p>
      <form className="editar-manga__alta" onSubmit={onRegistrar}>
        <label>
          Longitud (cm)
          <input
            type="number"
            min="0.1"
            step="0.1"
            value={alta.longitud}
            onChange={(event) => onAlta('longitud', event.target.value)}
          />
        </label>
        <label>
          Fecha y hora
          <input type="datetime-local" value={alta.fechaHora} onChange={(event) => onAlta('fechaHora', event.target.value)} />
        </label>
        <button type="submit" disabled={guardando === 'alta' || guardando === 'alta-t'}>
          Añadir
        </button>
      </form>
      {capturas.length === 0 ? (
        <p className="mangas__vacio">Todavía no hay capturas.</p>
      ) : (
        <ul className="editar-manga__lista">
          {capturas.map((captura) => {
            const borrador = borradores[captura.id] ?? borradorDe(captura)
            const ocupada = guardando === captura.id
            const pendiente =
              Number(borrador.longitud.replace(',', '.')) !== captura.longitud ||
              borrador.fechaHora !== recortarFecha(captura.fechaHora)
            return (
              <li key={captura.id}>
                <label>
                  Longitud (cm)
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={borrador.longitud}
                    onChange={(event) => onEditar(captura.id, 'longitud', event.target.value)}
                  />
                </label>
                <label>
                  Fecha y hora
                  <input
                    type="datetime-local"
                    value={borrador.fechaHora}
                    onChange={(event) => onEditar(captura.id, 'fechaHora', event.target.value)}
                  />
                </label>
                <div className="mangas__fila-acciones">
                  <button type="button" onClick={() => onGuardar(captura)} disabled={!pendiente || ocupada}>
                    {ocupada ? 'Guardando…' : 'Guardar'}
                  </button>
                  <button type="button" className="mangas__quitar" onClick={() => onQuitar(captura.id)} disabled={ocupada}>
                    Quitar
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function mensajeDe(causa: unknown, respaldo: string) {
  if (causa instanceof ApiError) return causa.message
  return causa instanceof Error ? causa.message : respaldo
}

function aperturaDe(asignacion: { openAt?: string | null; closeAt?: string | null } | undefined): Apertura {
  return {
    abierta: !asignacion?.closeAt,
    openAt: recortarFecha(asignacion?.openAt),
    closeAt: recortarFecha(asignacion?.closeAt),
  }
}

function cambiosDeApertura(
  asignacion: { openAt?: string | null; closeAt?: string | null } | undefined,
  formulario: Apertura,
): { ok: true; cambios: { openAt?: string | null; closeAt?: string | null } } | { ok: false; error: string } {
  const openAtActual = recortarFecha(asignacion?.openAt)
  const closeAtActual = recortarFecha(asignacion?.closeAt)
  if (formulario.abierta) {
    const cambios: { openAt?: string | null; closeAt?: string | null } = {}
    if (formulario.openAt !== openAtActual) cambios.openAt = formulario.openAt || null
    if (closeAtActual) cambios.closeAt = null
    return { ok: true, cambios }
  }
  const closeAt = formulario.closeAt || ahoraLocal()
  const openAt = formulario.openAt || openAtActual || minutoAntes(closeAt)
  if (openAt >= closeAt) return { ok: false, error: 'La apertura tiene que ser anterior al cierre.' }
  const cambios: { openAt?: string | null; closeAt?: string | null } = {}
  if (openAt !== openAtActual) cambios.openAt = openAt
  if (closeAt !== closeAtActual) cambios.closeAt = closeAt
  return { ok: true, cambios }
}

function borradorDe(captura: { longitud: number; fechaHora: string }): Borrador {
  return { longitud: String(captura.longitud), fechaHora: recortarFecha(captura.fechaHora) }
}

function recortarFecha(valor: string | null | undefined) {
  if (!valor) return ''
  return valor.slice(0, 16)
}

function ahoraLocal() {
  const fecha = new Date()
  fecha.setSeconds(0, 0)
  return formatoLocal(fecha)
}

function minutoAntes(valor: string) {
  const fecha = new Date(valor)
  fecha.setMinutes(fecha.getMinutes() - 1)
  return formatoLocal(fecha)
}

function formatoLocal(fecha: Date) {
  const dos = (numero: number) => String(numero).padStart(2, '0')
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`
}

function porFecha(a: { fechaHora: string }, b: { fechaHora: string }) {
  return a.fechaHora.localeCompare(b.fechaHora)
}
