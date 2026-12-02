const dateFormat = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatDate = (value: string) => dateFormat.format(new Date(value + 'T00:00:00Z'))
