import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calendarIndex, counts, monthAgenda, monthGrid, selection, teamLeads,
} from '../src/components/Calendar/calendarData.ts'

// Usamos dados de junho de 2026 para testar o calendário sem chamar a API.
const june = '2026-06-01'
const data = {
  ano: 2026,
  ambito: 'organizacao',
  // A Marta é responsável pelo João. A Rita fica fora da equipa da Marta.
  membros: [
    { id: 1, nome: 'Marta', responsavelId: null },
    { id: 2, nome: 'João', responsavelId: 1 },
    { id: 3, nome: 'Rita', responsavelId: null },
  ],
  feriados: [{ nome: 'Corpo de Deus', dataInicio: '2026-06-04', dataFim: '2026-06-04', nacional: true }],
  feriadosDisponiveis: true,
  // Indicamos os dias úteis para testar o que acontece nos feriados e fins de semana.
  diasUteis: ['2026-05-29', june, '2026-06-02', '2026-06-03', '2026-06-05', '2026-06-08'],
  // O primeiro pedido começa em maio e termina em junho.
  ferias: [
    { id: 1, colaboradorId: 1, estado: 3, dataInicio: '2026-05-29', dataFim: '2026-06-02' },
    { id: 2, colaboradorId: 2, estado: 2, dataInicio: june, dataFim: '2026-06-08' },
    { id: 3, colaboradorId: 3, estado: 3, dataInicio: june, dataFim: '2026-06-03' },
  ],
}

test('A grelha cobre semanas completas, incluindo anos bissextos e mudanças de ano', () => {
  assert.ok(monthGrid('2024-02-01').includes('2024-02-29'))
  // Março de 2026 precisa de seis semanas completas na grelha.
  assert.equal(monthGrid('2026-03-01').length, 42)
  // Testamos os dias de dezembro e janeiro que aparecem na mesma semana.
  assert.equal(monthGrid('2026-12-01').at(-1), '2027-01-03')
  assert.equal(monthGrid('2027-01-01')[0], '2026-12-28')
})

test('A agenda conta cada pedido uma vez e mantém os feriados apenas na grelha', () => {
  const index = calendarIndex(data, 'all', null)
  assert.equal(index.holidays.get('2026-06-04'), 'Corpo de Deus')
  // O pedido do João inclui um feriado e um sábado. Nenhum conta como dia de férias.
  assert.deepEqual(index.onDay('2026-06-04'), [])
  assert.deepEqual(index.onDay('2026-06-06'), [])
  // O mesmo pedido deve aparecer uma vez em cada mês que abrange.
  assert.deepEqual(monthAgenda(index, june), data.ferias)
  assert.deepEqual(monthAgenda(index, '2026-05-01'), [data.ferias[0]])
  assert.deepEqual(monthAgenda(index, '2026-07-01'), [])
})

test('A grelha e a agenda respeitam o filtro de equipa e o estado em simultâneo', () => {
  assert.deepEqual(teamLeads(data), [data.membros[0]])
  // O filtro da equipa da Marta deve incluir a própria Marta e o João.
  const team = calendarIndex(data, 'all', 1)
  assert.deepEqual(counts(team.onDay(june)), { approved: 1, pending: 1 })
  assert.deepEqual(team.members.map(m => m.id), [1, 2])
  // Verificamos se cada filtro mostra o mesmo pedido na grelha e na agenda.
  for (const [filter, expected] of [['ok', 1], ['wait', 2]]) {
    const index = calendarIndex(data, filter, 1)
    assert.deepEqual(index.onDay(june).map(r => r.id), [expected])
    assert.deepEqual(monthAgenda(index, june).map(r => r.id), [expected])
  }
  // Depois de aplicar os filtros, os três pedidos originais devem continuar disponíveis.
  assert.equal(data.ferias.length, 3)
})

test('A seleção suporta arrastar para trás e marcar um único dia', () => {
  // Mesmo que o utilizador arraste para trás, a data mais antiga fica no início.
  assert.deepEqual(selection('2026-06-05', june), { start: june, end: '2026-06-05' })
  assert.deepEqual(selection(june, june), { start: june, end: june })
})
