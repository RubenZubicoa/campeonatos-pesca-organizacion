import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  actualizarCaptura,
  crearCaptura,
  listarCapturas,
  listarMangas,
  listarParticipantes,
  quitarCaptura,
} from '../api'
import { capturasDe, type Captura } from '../data/capturas'
import { puntosDeCaptura } from '../data/clasificacion'
import type { Manga } from '../data/mangas'
import type { Participante } from '../data/participantes'
import './Clasificacion.css'

const vacio = { longitud: '', fechaHora: '' }

type Borrador = { longitud: string; fechaHora: string }

export function DetalleCapturas() {
  const { campeonatoId = '', mangaId = '', participanteId = '' } = useParams()
  const [participantes, setParticipantes] = useState<Participante[]>([])
  const [mangas, setMangas] = useState<Manga[]>([])
  const [capturas, setCapturas] = useState<Captura[]>([])
  const [nueva, setNueva] = useState(vacio)
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({})
  const [guardando, setGuardando] = useState('')
  const [error, setError] = useState('')
  const participante = participantes.find((item) => item.id === participanteId)
  const manga = mangas.find((item) => item.id === mangaId)
  const delParticipante = capturasDe(capturas, participanteId, mangaId)
  const total = delParticipante.reduce((suma, captura) => suma + puntosDeCaptura(captura.longitud), 0)

  useEffect(() => {
    let activo = true
    Promise.all([
      listarParticipantes(campeonatoId),
      listarMangas(campeonatoId),
      listarCapturas(campeonatoId, { participanteId, mangaId }),
    ])
      .then(([inscritos, mangasCargadas, capturasCargadas]) => {
        if (!activo) return
        setParticipantes(inscritos)
        setMangas(mangasCargadas)
        setCapturas(capturasCargadas)
        setBorradores(Object.fromEntries(capturasCargadas.map((captura) => [captura.id, borradorDe(captura)])))
      })
      .catch((causa: unknown) => {
        if (activo) setError(causa instanceof Error ? causa.message : 'No se han podido cargar las capturas.')
      })
    return () => {
      activo = false
    }
  }, [campeonatoId, participanteId, mangaId])

  async function registrar(evento: FormEvent) {
    evento.preventDefault()
    const longitud = Number(nueva.longitud)
    if (!nueva.fechaHora || !Number.isFinite(longitud) || longitud <= 0) {
      setError('Indica una longitud en centímetros y la fecha y hora.')
      return
    }
    try {
      const creada = await crearCaptura(campeonatoId, {
        participanteId,
        mangaId,
        longitud,
        fechaHora: nueva.fechaHora,
      })
      setCapturas((actual) => [...actual, creada])
      setBorradores((actual) => ({ ...actual, [creada.id]: borradorDe(creada) }))
      setNueva(vacio)
      setError('')
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido registrar la captura.')
    }
  }

  function editar(id: string, campo: keyof Borrador, valor: string) {
    setBorradores((actual) => ({
      ...actual,
      [id]: { ...(actual[id] ?? { longitud: '', fechaHora: '' }), [campo]: valor },
    }))
  }

  async function guardar(captura: Captura) {
    const borrador = borradores[captura.id] ?? borradorDe(captura)
    const longitud = Number(borrador.longitud)
    if (!borrador.fechaHora || !Number.isFinite(longitud) || longitud <= 0) {
      setError('Indica una longitud en centímetros y la fecha y hora.')
      return
    }
    if (!cambiada(captura, borrador)) return
    setGuardando(captura.id)
    try {
      const actualizada = await actualizarCaptura(campeonatoId, captura.id, {
        longitud,
        fechaHora: borrador.fechaHora,
        mangaId,
      })
      setCapturas((actual) => actual.map((item) => (item.id === captura.id ? actualizada : item)))
      setBorradores((actual) => ({ ...actual, [actualizada.id]: borradorDe(actualizada) }))
      setError('')
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido actualizar la captura.')
    } finally {
      setGuardando('')
    }
  }

  async function quitar(id: string) {
    try {
      await quitarCaptura(campeonatoId, id)
      setCapturas((actual) => actual.filter((captura) => captura.id !== id))
      setBorradores((actual) => {
        const siguiente = { ...actual }
        delete siguiente[id]
        return siguiente
      })
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido quitar la captura.')
    }
  }

  return (
    <section className="detalle">
      <Link className="detalle__volver" to={`/campeonatos/${campeonatoId}/clasificacion`}>
        Volver
      </Link>
      <header className="detalle__cabecera">
        <div>
          <p className="eyebrow">Capturas</p>
          <h2>{participante?.nombre ?? 'Participante'}</h2>
          <p className="detalle__manga">{manga?.nombre ?? 'Manga'}</p>
        </div>
        <p className="detalle__total">
          <span>Puntos de la manga</span>
          <strong>{textoPuntos(total)}</strong>
        </p>
      </header>

      <form className="detalle__alta" onSubmit={registrar}>
        <label>
          Longitud (cm)
          <input
            type="number"
            min="0.1"
            step="0.1"
            value={nueva.longitud}
            onChange={(event) => setNueva((actual) => ({ ...actual, longitud: event.target.value }))}
          />
        </label>
        <label>
          Fecha y hora
          <input
            type="datetime-local"
            value={nueva.fechaHora}
            onChange={(event) => setNueva((actual) => ({ ...actual, fechaHora: event.target.value }))}
          />
        </label>
        <button type="submit">Registrar captura</button>
      </form>
      {error && <p className="detalle__error">{error}</p>}

      {delParticipante.length === 0 ? (
        <p className="detalle__vacio">Todavía no hay capturas en esta manga.</p>
      ) : (
        <ul className="detalle__lista">
          {delParticipante.map((captura) => {
            const borrador = borradores[captura.id] ?? borradorDe(captura)
            const pendiente = cambiada(captura, borrador)
            const ocupada = guardando === captura.id
            return (
              <li key={captura.id}>
                <p className="detalle__puntos">
                  <span>Puntos de la captura</span>
                  <strong>{textoPuntos(puntosDeCaptura(captura.longitud))}</strong>
                </p>
                <div className="detalle__campos">
                  <label>
                    Longitud (cm)
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={borrador.longitud}
                      onChange={(event) => editar(captura.id, 'longitud', event.target.value)}
                    />
                  </label>
                  <label>
                    Fecha y hora
                    <input
                      type="datetime-local"
                      value={borrador.fechaHora}
                      onChange={(event) => editar(captura.id, 'fechaHora', event.target.value)}
                    />
                  </label>
                  <div className="detalle__acciones">
                    <button type="button" onClick={() => guardar(captura)} disabled={!pendiente || ocupada}>
                      {ocupada ? 'Guardando…' : 'Guardar'}
                    </button>
                    <button
                      type="button"
                      className="detalle__quitar"
                      onClick={() => quitar(captura.id)}
                      disabled={ocupada}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function borradorDe(captura: Captura): Borrador {
  return {
    longitud: String(captura.longitud),
    fechaHora: captura.fechaHora,
  }
}

function cambiada(captura: Captura, borrador: Borrador) {
  return Number(borrador.longitud) !== captura.longitud || borrador.fechaHora !== captura.fechaHora
}

function textoPuntos(puntos: number) {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 }).format(puntos)
}
