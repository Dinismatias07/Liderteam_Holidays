namespace Liderteam.Holidays.Api.Services;

public static class CalculoDiasUteisService
{
    public static int Calcular(DateOnly dataInicio, DateOnly dataFim, IReadOnlyList<FeriadoCalendario> feriados)
    {
        if (dataFim < dataInicio)
        {
            throw new ArgumentOutOfRangeException(nameof(dataFim), "A data de fim deve ser igual ou posterior à data de início.");
        }

        var diasUteis = 0;
        for (var dia = dataInicio.DayNumber; dia <= dataFim.DayNumber; dia++)
        {
            var data = DateOnly.FromDayNumber(dia);
            if (data.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday) &&
                !feriados.Any(feriado => feriado.DataInicio <= data && data <= feriado.DataFim))
            {
                diasUteis++;
            }
        }

        return diasUteis;
    }
}
