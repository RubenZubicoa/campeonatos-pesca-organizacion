import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { crearCampeonato, listarCampeonatos } from '../api'
import { fechaLegible, type Campeonato } from '../data/campeonatos'
import './Home.css'

const vacio = { nombre: '', fecha: '', lugar: '', medidaMinima: '', puntosT: '', duos: false }

export function Campeonatos() {
  const navigate = useNavigate()
  const [campeonatos, setCampeonatos] = useState<Campeonato[]>([])
  const [abierto, setAbierto] = useState(false)
  const [formulario, setFormulario] = useState(vacio)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true
    listarCampeonatos()
      .then((lista) => {
        if (activo) setCampeonatos(lista)
      })
      .catch((causa: unknown) => {
        if (activo) setError(causa instanceof Error ? causa.message : 'No se han podido cargar los campeonatos.')
      })
    return () => {
      activo = false
    }
  }, [])

  function actualizar<K extends keyof typeof vacio>(campo: K, valor: (typeof vacio)[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }))
    setError('')
  }

  async function crear(evento: FormEvent) {
    evento.preventDefault()
    const nombre = formulario.nombre.trim()
    const fecha = formulario.fecha.trim()
    const lugar = formulario.lugar.trim()
    const medidaMinima = numero(formulario.medidaMinima)
    const puntosT = numero(formulario.puntosT)

    if (!nombre || !fecha || !lugar) {
      setError('Completa nombre, fecha y lugar.')
      return
    }
    if (medidaMinima === null || medidaMinima < 0) {
      setError('La medida mínima tiene que ser un número igual o mayor que cero.')
      return
    }
    if (puntosT === null || puntosT < 0) {
      setError('Los puntos T tienen que ser un número igual o mayor que cero.')
      return
    }

    setGuardando(true)
    try {
      const creado = await crearCampeonato({ nombre, fecha, lugar, medidaMinima, puntosT, duos: formulario.duos })
      setCampeonatos((actual) => [...actual, creado])
      navigate(`/campeonatos/${creado.id}`)
    } catch (causa: unknown) {
      setError(causa instanceof Error ? causa.message : 'No se ha podido crear el campeonato.')
      setGuardando(false)
    }
  }

  return (
    <section className="home">
      <div className="home__cabecera">
        <div>
          <p className="eyebrow">The Lake</p>
          <h1>Campeonatos</h1>
          <p className="lead">
            Cada campeonato es independiente. Participantes y clasificación viven
            dentro de la prueba que les corresponde.
          </p>
        </div>
        <button type="button" onClick={() => { setAbierto((valor) => !valor); setError('') }}>
          {abierto ? 'Cerrar' : 'Crear campeonato'}
        </button>
      </div>

      {abierto && (
        <form className="home__alta" onSubmit={crear}>
          <h2>Nuevo campeonato</h2>
          <div className="home__campos">
            <label className="home__ancho">
              Nombre
              <input value={formulario.nombre} onChange={(event) => actualizar('nombre', event.target.value)} />
            </label>
            <label>
              Fecha
              <input type="date" value={formulario.fecha} onChange={(event) => actualizar('fecha', event.target.value)} />
            </label>
            <label>
              Lugar
              <input value={formulario.lugar} onChange={(event) => actualizar('lugar', event.target.value)} />
            </label>
            <label>
              Medida mínima (cm)
              <input
                type="number"
                min={0}
                step="any"
                value={formulario.medidaMinima}
                onChange={(event) => actualizar('medidaMinima', event.target.value)}
              />
            </label>
            <label>
              Puntos T
              <input
                type="number"
                min={0}
                step="any"
                value={formulario.puntosT}
                onChange={(event) => actualizar('puntosT', event.target.value)}
              />
            </label>
            <label className={`home__duos home__ancho${formulario.duos ? ' is-on' : ''}`}>
              <span>
                <strong>Dúos</strong>
                <em>{formulario.duos ? 'La prueba se disputa por parejas.' : 'La prueba es individual.'}</em>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={formulario.duos}
                onChange={(event) => actualizar('duos', event.target.checked)}
              />
              <span className="home__interruptor" aria-hidden="true" />
            </label>
          </div>
          {error && <p className="home__error">{error}</p>}
          <button type="submit" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear campeonato'}
          </button>
        </form>
      )}

      {!abierto && error && <p className="home__error">{error}</p>}
      <ul className="home__cards">
        {campeonatos.map((campeonato) => (
          <li key={campeonato.id}>
            <Link className="card-link" to={`/campeonatos/${campeonato.id}`}>
              <h2>{campeonato.nombre}</h2>
              <p>
                {fechaLegible(campeonato.fecha)} · {campeonato.lugar}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function numero(valor: string) {
  const texto = valor.trim().replace(',', '.')
  if (texto === '') return null
  const parsed = Number(texto)
  return Number.isFinite(parsed) ? parsed : null
}
