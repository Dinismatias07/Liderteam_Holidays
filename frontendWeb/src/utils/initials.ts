// Cria as iniciais que aparecem junto ao nome do utilizador.
export function initials(name: string) {
  // Retiramos os espaços das pontas e separamos os nomes.
  const words = name.trim().split(/\s+/)
  // Só usamos a inicial do último nome quando há mais de um nome.
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : ''
  // Juntamos as iniciais e passamos as letras para maiúsculas.
  return (words[0].charAt(0) + last).toLocaleUpperCase('pt-PT')
}
