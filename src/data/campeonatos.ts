const meses = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export function fechaLegible(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor
  const [anio, mes, dia] = valor.split('-').map(Number)
  const nombre = meses[mes - 1]
  if (!nombre || !dia) return valor
  return `${dia} ${nombre} ${anio}`
}

export function fechaIso(valor: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor
  const texto = sinTilde(valor.trim().toLowerCase())
  const coincidencia = texto.match(/^(\d{1,2})(?:\s+de)?\s+([a-z]+)\s+(\d{4})$/)
  if (!coincidencia) return ''
  const mes = meses.findIndex((nombre) => sinTilde(nombre) === coincidencia[2])
  if (mes < 0) return ''
  return `${coincidencia[3]}-${String(mes + 1).padStart(2, '0')}-${coincidencia[1].padStart(2, '0')}`
}

function sinTilde(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export type Campeonato = {
  id: string
  nombre: string
  fecha: string
  lugar: string
  medidaMinima: number
  puntosT: number
  duos: boolean
}

export const campeonatos: Campeonato[] = [
  {
    id: 'primavera-2026',
    nombre: 'Campeonato de primavera',
    fecha: '12 abril 2026',
    lugar: 'The Lake',
    medidaMinima: 0,
    puntosT: 0,
    duos: false,
  },
  {
    id: 'otono-2026',
    nombre: 'Campeonato de otoño',
    fecha: '18 octubre 2026',
    lugar: 'The Lake',
    medidaMinima: 0,
    puntosT: 0,
    duos: false,
  },
]

export function getCampeonato(id: string | undefined) {
  return campeonatos.find((campeonato) => campeonato.id === id)
}
