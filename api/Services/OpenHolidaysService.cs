using System.Text.Json;

namespace Liderteam.Holidays.Api.Services;

public sealed class OpenHolidaysService(
    HttpClient cliente, IConfiguration configuracao, ILogger<OpenHolidaysService> logger)
{
    public async Task<IReadOnlyList<FeriadoCalendario>?> ObterAsync(
        DateOnly inicio, DateOnly fim, CancellationToken cancellationToken)
    {
        var municipio = configuracao["Feriados:CodigoMunicipio"] ?? "PT-PO-PV";
        var consulta = FormattableString.Invariant(
            $"PublicHolidays?countryIsoCode=PT&languageIsoCode=PT&validFrom={inicio:yyyy-MM-dd}&validTo={fim:yyyy-MM-dd}");

        try
        {
            var feriados = await cliente.GetFromJsonAsync<FeriadoOpenHolidays[]>(consulta, cancellationToken)
                ?? throw new JsonException("O OpenHolidays devolveu uma resposta vazia.");

            return feriados
                .Where(f => f.StartDate <= fim && f.EndDate >= inicio &&
                    (f.Nationwide || (f.Subdivisions?.Any(s => s.Code == municipio) ?? false)))
                .Select(f => new FeriadoCalendario(f.StartDate, f.EndDate,
                    f.Name.FirstOrDefault(n => n.Language == "PT")?.Text ?? f.Name.FirstOrDefault()?.Text
                        ?? "Feriado", f.Nationwide))
                .Distinct()
                .OrderBy(f => f.DataInicio)
                .ThenBy(f => f.Nome)
                .ToArray();
        }
        catch (Exception erro) when (erro is HttpRequestException or JsonException or NotSupportedException ||
            (erro is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            logger.LogWarning(erro, "Não foi possível consultar os feriados de {Inicio} a {Fim}.", inicio, fim);
            return null;
        }
    }

    private sealed record FeriadoOpenHolidays(
        DateOnly StartDate, DateOnly EndDate, bool Nationwide, NomeOpenHolidays[] Name,
        SubdivisaoOpenHolidays[]? Subdivisions);

    private sealed record NomeOpenHolidays(string Language, string Text);
    private sealed record SubdivisaoOpenHolidays(string Code);
}

public sealed record FeriadoCalendario(DateOnly DataInicio, DateOnly DataFim, string Nome, bool Nacional);
