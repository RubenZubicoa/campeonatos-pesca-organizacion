import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { listarCapturas, listarCapturasPequenas, listarMangas, listarParticipantes } from '../api'
import type { Captura, CapturaPequena } from '../data/capturas'
import { clasificacionFinal, clasificarManga, contarCapturasT } from '../data/clasificacion'
import type { Manga } from '../data/mangas'
import type { Participante } from '../data/participantes'
import type { ContextoCampeonato } from './CampeonatoLayout'
import './Clasificacion.css'

type Datos = {
  mangas: {
    id: string
    nombre: string
    filas: {
      participanteId: string
      nombre: string
      capturasT: number
      puntos: number | null
      puesto: number | null
    }[]
  }[]
  final: {
    participanteId: string
    nombre: string
    puestos: (number | null)[]
    suma: number | null
    puntosTotales: number | null
    puesto: number | null
  }[]
}

const vacia: Datos = { mangas: [], final: [] }

export function Clasificacion() {
  const { campeonatoId = '' } = useParams()
  const { campeonato } = useOutletContext<ContextoCampeonato>()
  const [datos, setDatos] = useState<Datos>(vacia)
  const [error, setError] = useState('')
  const [avisoT, setAvisoT] = useState('')
  const [cargando, setCargando] = useState(true)
  const [refrescando, setRefrescando] = useState(false)

  const cargar = useCallback(async () => {
    const [mangas, participantes, capturas, pequenas] = await Promise.all([
      listarMangas(campeonatoId),
      listarParticipantes(campeonatoId),
      listarCapturas(campeonatoId),
      listarCapturasPequenas(campeonatoId).catch(() => null),
    ])
    return {
      datos: armarClasificacion(mangas, participantes, capturas, pequenas ?? [], campeonato.puntosT),
      avisoT: pequenas
        ? ''
        : 'Las capturas T no entran en esta clasificación hasta que la API esté desplegada.',
    }
  }, [campeonatoId, campeonato.puntosT])

  useEffect(() => {
    let activo = true
    setCargando(true)
    setError('')
    cargar()
      .then((clasificacion) => {
        if (!activo) return
        setDatos(clasificacion.datos)
        setAvisoT(clasificacion.avisoT)
      })
      .catch((causa: unknown) => {
        if (activo) setError(causa instanceof Error ? causa.message : 'No se ha podido cargar la clasificación.')
      })
      .finally(() => {
        if (activo) setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [cargar])

  async function refrescar() {
    setRefrescando(true)
    setError('')
    try {
      const clasificacion = await cargar()
      setDatos(clasificacion.datos)
      setAvisoT(clasificacion.avisoT)
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido cargar la clasificación.')
    } finally {
      setRefrescando(false)
    }
  }

  if (cargando) return <p className="clasificacion__vacio">Cargando la clasificación…</p>

  return (
    <div className="clasificacion">
      <div className="clasificacion__cabecera">
        <p>
          En cada manga, cada captura vale su medida al cubo más 300. Cada T suma los puntos T del campeonato (
          {textoPuntos(campeonato.puntosT)}). Los puntos del participante son la suma de ambas.
        </p>
        <button type="button" onClick={refrescar} disabled={refrescando}>
          {refrescando ? 'Actualizando…' : 'Refrescar'}
        </button>
      </div>
      {error && <p className="clasificacion__error">{error}</p>}
      {avisoT && <p className="clasificacion__error">{avisoT}</p>}
      {datos.mangas.length === 0 ? (
        <p className="clasificacion__vacio">Todavía no hay mangas para clasificar.</p>
      ) : (
        <>
      {datos.mangas.map((manga) => (
        <section key={manga.id} className="clasificacion__bloque">
          <h2>{manga.nombre}</h2>
          <div className="clasificacion__tabla">
            <table>
              <thead>
                <tr>
                  <th>Puesto</th>
                  <th>Participante</th>
                  <th>T</th>
                  <th>Puntos</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {manga.filas.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No hay participantes en esta clasificación.</td>
                  </tr>
                ) : (
                  manga.filas.map((fila) => (
                    <tr key={fila.participanteId}>
                      <td>{textoPuesto(fila.puesto)}</td>
                      <td>{fila.nombre ?? 'Participante'}</td>
                      <td>{fila.capturasT}</td>
                      <td>{textoPuntos(fila.puntos)}</td>
                      <td>
                        <Link to={`${manga.id}/${fila.participanteId}`}>Ver detalle</Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="clasificacion__bloque">
        <h2>Clasificación final</h2>
        <p>El puesto final sale de los puestos de cada manga. Los puntos totales suman los puntos de todas las mangas.</p>
        <Tabla
          columnas={['Puesto', 'Participante', ...datos.mangas.map((manga) => manga.nombre), 'Suma de puestos', 'Puntos totales']}
          filas={datos.final.map((fila) => [
            textoPuesto(fila.puesto),
            fila.nombre ?? 'Participante',
            ...fila.puestos.map(textoPuesto),
            fila.suma === null ? 'Pendiente' : String(fila.suma),
            textoPuntos(fila.puntosTotales),
          ])}
        />
      </section>
        </>
      )}
    </div>
  )
}

function Tabla({ columnas, filas }: { columnas: string[]; filas: string[][] }) {
  return (
    <div className="clasificacion__tabla">
      <table>
        <thead>
          <tr>
            {columnas.map((columna) => (
              <th key={columna}>{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.length === 0 ? (
            <tr>
              <td colSpan={columnas.length}>No hay participantes en esta clasificación.</td>
            </tr>
          ) : (
            filas.map((fila) => (
              <tr key={fila.join('-')}>
                {fila.map((celda, indice) => (
                  <td key={`${fila[1]}-${indice}`}>{celda}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function armarClasificacion(
  mangas: Manga[],
  participantes: Participante[],
  capturas: Captura[],
  pequenas: CapturaPequena[],
  puntosT: number,
): Datos {
  const nombres = new Map(participantes.map((participante) => [participante.id, participante.nombre]))
  const final = clasificacionFinal(mangas, participantes, capturas, pequenas, puntosT)
  return {
    mangas: mangas.map((manga) => ({
      id: manga.id,
      nombre: manga.nombre,
      filas: clasificarManga(manga, participantes, capturas, pequenas, puntosT).map((fila) => ({
        ...fila,
        nombre: nombres.get(fila.participanteId) ?? 'Participante',
        capturasT: contarCapturasT(manga.id, fila.participanteId, pequenas),
      })),
    })),
    final: final.map((fila) => ({
      ...fila,
      nombre: nombres.get(fila.participanteId) ?? 'Participante',
    })),
  }
}

function textoPuesto(puesto: number | null) {
  return puesto === null ? 'Pendiente' : String(puesto)
}

function textoPuntos(puntos: number | null) {
  if (puntos === null) return 'Pendiente'
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 }).format(puntos)
}
