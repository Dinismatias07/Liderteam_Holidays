namespace Liderteam.Holidays.Api.Services;

// O calendário e os pedidos de férias usam as mesmas funções para identificar os dias úteis.
public static class CalculoDiasUteisService
{
    // Conta os dias úteis entre as duas datas recebidas.
    public static int Calcular(DateOnly dataInicio, DateOnly dataFim, IReadOnlyList<FeriadoCalendario> feriados)
    {
        // A data final não pode ser anterior à data de início.
        if (dataFim < dataInicio)
        {
            throw new ArgumentOutOfRangeException(nameof(dataFim), "A data de fim deve ser igual ou posterior à data de início.");
        }

        // Começamos a contagem em zero e percorremos o período até ao último dia, inclusive.
        var diasUteis = 0;
        for (var dia = dataInicio.DayNumber; dia <= dataFim.DayNumber; dia++)
        {
            // Só somamos um dia quando a data é útil.
            if (EhDiaUtil(DateOnly.FromDayNumber(dia), feriados))
            {
                diasUteis++;
            }
        }

        return diasUteis;
    }

    // Procura o primeiro dia de trabalho depois das férias.
    public static DateOnly? CalcularRegresso(DateOnly dataFim, DateOnly fimCalendario,
        IReadOnlyList<FeriadoCalendario> feriados, IReadOnlyList<(DateOnly Inicio, DateOnly Fim)> feriasAprovadas)
    {
        // Começamos no dia seguinte ao fim das férias e avançamos um dia de cada vez.
        for (var dia = dataFim.AddDays(1); dia <= fimCalendario; dia = dia.AddDays(1))
        {
            // Para haver regresso, o dia tem de ser útil e estar fora dos outros períodos aprovados.
            if (EhDiaUtil(dia, feriados) && !feriasAprovadas.Any(p => p.Inicio <= dia && dia <= p.Fim))
            {
                return dia;
            }
        }

        // Devolvemos null se não encontrarmos um dia de regresso nas datas consultadas.
        return null;
    }

    // Um dia é útil se não for sábado, domingo ou feriado.
    internal static bool EhDiaUtil(DateOnly dia, IReadOnlyList<FeriadoCalendario> feriados) =>
        dia.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday) &&
        // Um feriado pode abranger mais de um dia, por isso verificamos o início e o fim.
        !feriados.Any(feriado => feriado.DataInicio <= dia && dia <= feriado.DataFim);
}
