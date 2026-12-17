import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { actualizarManga, listarMangas } from '../api'
import type { Manga, RangoHorario } from '../data/mangas'
import './Mangas.css'

type Formulario = {
  nombre: string
  inicio1: string
  fin1: string
  inicio2: string
  fin2: string
}

export function EditarManga() {
  const { campeonatoId = '', mangaId = '' } = useParams()
  const consulta = `${campeonatoId}:${mangaId}`
  const [consultaCargada, setConsultaCargada] = useState(consulta)
  const [cargando, setCargando] = useState(true)
  const [manga, setManga] = useState<Manga | null>(null)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  if (consultaCargada !== consulta) {
    setConsultaCargada(consulta)
    setCargando(true)
    setError('')
    setAviso('')
  }

  useEffect(() => {
    let activo = true
    listarMangas(campeonatoId)
      .then((mangas) => {
        if (!activo) return
        const encontrada = mangas.find((item) => item.id === mangaId) ?? null
        setManga(encontrada)
        setFormulario(encontrada ? formularioDe(encontrada) : null)
        setError(encontrada ? '' : 'Esa manga no existe.')
      })
      .catch((causa: unknown) => {
        if (activo) setError(causa instanceof Error ? causa.message : 'No se ha podido cargar la manga.')
      })
      .finally(() => {
        if (activo) setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [campeonatoId, mangaId])

  function actualizar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setFormulario((actual) => (actual ? { ...actual, [campo]: valor } : actual))
    setError('')
    setAviso('')
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!manga || !formulario) return
    const nombre = formulario.nombre.trim()
    const rangos: [RangoHorario, RangoHorario] = [
      { inicio: formulario.inicio1, fin: formulario.fin1 },
      { inicio: formulario.inicio2, fin: formulario.fin2 },
    ]
    if (!nombre || rangos.some((rango) => !rango.inicio || !rango.fin)) {
      setError('Indica el nombre y las dos franjas horarias.')
      return
    }
    if (rangos.some((rango) => rango.inicio >= rango.fin)) {
      setError('En cada franja, la hora de inicio tiene que ser anterior a la de fin.')
      return
    }
    const cambios: { nombre?: string; rangos?: [RangoHorario, RangoHorario] } = {}
    if (nombre !== manga.nombre) cambios.nombre = nombre
    if (
      rangos[0].inicio !== manga.rangos[0].inicio ||
      rangos[0].fin !== manga.rangos[0].fin ||
      rangos[1].inicio !== manga.rangos[1].inicio ||
      rangos[1].fin !== manga.rangos[1].fin
    ) {
      cambios.rangos = rangos
    }
    if (Object.keys(cambios).length === 0) {
      setAviso('No hay cambios.')
      return
    }
    setGuardando(true)
    try {
      const actualizada = await actualizarManga(campeonatoId, manga.id, cambios)
      setManga(actualizada)
      setFormulario(formularioDe(actualizada))
      setError('')
      setAviso('Manga guardada.')
    } catch (causa: unknown) {
      setAviso('')
      setError(causa instanceof Error ? causa.message : 'No se ha podido guardar la manga.')
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) return <p className="mangas__vacio">Cargando la manga…</p>
  if (!manga || !formulario) return <p className="mangas__error">{error || 'Esa manga no existe.'}</p>

  return (
    <div className="mangas editar-manga">
      <Link className="editar-manga__volver" to={`/campeonatos/${campeonatoId}/mangas`}>
        Volver a las mangas
      </Link>
      <form className="mangas__form" onSubmit={guardar}>
        <h2>Editar manga</h2>
        <p>Nombre y horario de las dos franjas.</p>
        <label>
          Nombre
          <input value={formulario.nombre} onChange={(event) => actualizar('nombre', event.target.value)} />
        </label>
        <fieldset>
          <legend>Primera mitad</legend>
          <label>
            Desde
            <input type="time" value={formulario.inicio1} onChange={(event) => actualizar('inicio1', event.target.value)} />
          </label>
          <label>
            Hasta
            <input type="time" value={formulario.fin1} onChange={(event) => actualizar('fin1', event.target.value)} />
          </label>
        </fieldset>
        <fieldset>
          <legend>Segunda mitad</legend>
          <label>
            Desde
            <input type="time" value={formulario.inicio2} onChange={(event) => actualizar('inicio2', event.target.value)} />
          </label>
          <label>
            Hasta
            <input type="time" value={formulario.fin2} onChange={(event) => actualizar('fin2', event.target.value)} />
          </label>
        </fieldset>
        {error && <p className="mangas__error">{error}</p>}
        {aviso && <p className="editar-manga__aviso">{aviso}</p>}
        <button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar manga'}
        </button>
      </form>
    </div>
  )
}

function formularioDe(manga: Manga): Formulario {
  return {
    nombre: manga.nombre,
    inicio1: manga.rangos[0]?.inicio ?? '',
    fin1: manga.rangos[0]?.fin ?? '',
    inicio2: manga.rangos[1]?.inicio ?? '',
    fin2: manga.rangos[1]?.fin ?? '',
  }
}
