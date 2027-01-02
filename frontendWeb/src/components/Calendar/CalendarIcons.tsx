// Guardamos aqui o desenho de cada ícone para o reutilizar no calendário.
const icons = {
  up: 'M5 19 19 5M6 5h13v13',
  right: 'M4 12h16m-6-6 6 6-6 6',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  down: 'm6 9 6 6 6-6',
  plus: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M6 18 18 6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
  ok: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-13 .1 2.7 2.7 5.5-5.8',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm2-3v6m10-6v6M3 11h18M8 15h1m5 0h1',
  group: 'M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M9 10a3.6 3.6 0 1 1 0-7.2A3.6 3.6 0 0 1 9 10ZM16 3a3.6 3.6 0 0 1 0 7m1 4a5 5 0 0 1 5 5v1',
  single: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
  building: 'M3 21h18M5 21V4h10v17M15 10h4v11M8 8h1m2 0h1m-4 4h1m2 0h1m-3 9v-5h2v5',
  sun: 'M2 17h20M6 17a6 6 0 1 1 12 0m-6-14v3m-8 0 2 2m14-2-2 2M4 21h16',
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
}

// O nome recebido pelo componente indica qual dos desenhos queremos mostrar.
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    // O ícone usa a cor do texto e fica oculto para os leitores de ecrã.
    <svg aria-hidden="true" className="ico" width="18" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  )
}

// O StatusTag identifica o estado do pedido ou indica que o dia é feriado.
export function StatusTag({ kind }: { kind: 'ok' | 'wait' | 'hol' }) {
  return (
    <span className={'statusTag ' + kind}>
      {/* O texto permite distinguir os estados sem depender apenas das cores. */}
      <Icon name={kind === 'hol' ? 'flag' : kind === 'ok' ? 'ok' : 'clock'} />
      <span>{kind === 'hol' ? 'Feriado' : kind === 'ok' ? 'Aprovado' : 'Pendente'}</span>
    </span>
  )
}
