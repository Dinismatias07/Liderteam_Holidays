using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Liderteam.Holidays.Api.Services;

public static class SaldosService
{
    private const int DiasPorMesCompleto = 2;
    private const int LimiteDiasAnoAdmissao = 20;
    private const int DiasAnuais = 22;
    private const int MesesMinimosDeContrato = 6;
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    public static async Task<SaldoFerias> ObterOuCriarSaldoAnualAsync(
        HolidaysDbContext db, int utilizadorId, short ano, CancellationToken cancellationToken)
    {
        var anoAtual = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa).Year;
        if (ano != anoAtual && ano != anoAtual + 1)
        {
            throw new ArgumentOutOfRangeException(nameof(ano), "O ano deve ser o atual ou o seguinte.");
        }

        var utilizador = await db.Utilizadores.AsNoTracking()
            .SingleOrDefaultAsync(u => u.Id == utilizadorId && u.Ativo, cancellationToken)
            ?? throw new InvalidOperationException("É necessário um utilizador ativo para criar o saldo.");

        var saldosDoAno = db.SaldosFerias.AsNoTracking()
            .Where(saldo => saldo.UtilizadorId == utilizadorId && saldo.Ano == ano);
        var saldoExistente = await saldosDoAno.SingleOrDefaultAsync(cancellationToken);
        if (saldoExistente is not null)
        {
            return saldoExistente;
        }

        var diasAtribuidos = CalcularDiasAtribuidos(utilizador.DataAdmissao, ano);
        var saldoNovo = new SaldoFerias
        {
            UtilizadorId = utilizadorId,
            Ano = ano,
            DiasAtribuidos = diasAtribuidos,
            DiasTransitados = 0,
            DiasDisponiveis = diasAtribuidos
        };

        db.SaldosFerias.Add(saldoNovo);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return saldoNovo;
        }
        catch (DbUpdateException erro) when (
            erro.InnerException is SqlException { Number: 2601 or 2627 } &&
            erro.Entries.Count == 1 && ReferenceEquals(erro.Entries[0].Entity, saldoNovo))
        {
            // Outra operação pode ter criado o saldo entre a consulta e a gravação.
            db.Entry(saldoNovo).State = EntityState.Detached;
            saldoExistente = await saldosDoAno.SingleOrDefaultAsync(cancellationToken);
            if (saldoExistente is null)
            {
                throw;
            }

            return saldoExistente;
        }
    }

    public static int CalcularDiasAtribuidos(DateOnly dataAdmissao, int ano)
    {
        if (ano < dataAdmissao.Year)
        {
            return 0;
        }

        if (ano > dataAdmissao.Year)
        {
            return DiasAnuais;
        }

        var fimDoAno = new DateOnly(ano, 12, 31);
        var mesesCompletos = fimDoAno.Month - dataAdmissao.Month;

        return Math.Min(mesesCompletos * DiasPorMesCompleto, LimiteDiasAnoAdmissao);
    }

    public static DateOnly CalcularDataDisponibilidadeAnoAdmissao(DateOnly dataAdmissao)
    {
        return dataAdmissao.AddMonths(MesesMinimosDeContrato);
    }
}
