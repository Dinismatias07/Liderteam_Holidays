using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/me/saldos")]
public sealed class SaldosController(HolidaysDbContext db) : ControllerBase
{
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    [HttpGet("/api/equipa/saldos")]
    public async Task<ActionResult<List<SaldoColaboradorResponse>>> ConsultarEquipa(
        [FromQuery] short ano, CancellationToken cancellationToken)
    {
        if (ano is < 2000 or > 2100)
        {
            return BadRequest(new ProblemDetails { Title = "Indica um ano entre 2000 e 2100." });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        var responsavelId = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo && (u.Perfil == 2 || u.Perfil == 3))
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
        if (responsavelId is null)
        {
            return Forbid();
        }

        var saldos = await (
            from colaborador in db.Utilizadores
            where db.AtribuicoesResponsavel.Any(a => a.ColaboradorId == colaborador.Id &&
                a.ResponsavelId == responsavelId && a.DataFim == null)
            join saldo in db.SaldosFerias.Where(s => s.Ano == ano) on colaborador.Id equals saldo.UtilizadorId into saldosAnuais
            from saldo in saldosAnuais.DefaultIfEmpty()
            orderby colaborador.Nome, colaborador.Id
            select new SaldoColaboradorResponse(colaborador.Id, colaborador.Nome, ano,
                saldo == null ? null : new TotaisSaldoEquipaResponse(
                    saldo.DiasAtribuidos,
                    saldo.DiasTransitados,
                    db.AjustesSaldo.Where(a => a.SaldoFeriasId == saldo.Id).Sum(a => (int?)a.Dias) ?? 0,
                    db.PedidosFerias.Where(p => p.UtilizadorId == colaborador.Id && p.Ano == ano &&
                        p.Estado == Pendente).Sum(p => p.DiasUteis) ?? 0,
                    db.PedidosFerias.Where(p => p.UtilizadorId == colaborador.Id && p.Ano == ano &&
                        p.Estado == Aprovado).Sum(p => p.DiasUteis) ?? 0,
                    saldo.DiasDisponiveis)))
            .ToListAsync(cancellationToken);

        return Ok(saldos);
    }

    [HttpGet("{ano}")]
    public async Task<ActionResult<SaldoAnualResponse>> Consultar(short ano, CancellationToken cancellationToken)
    {
        if (ano is < 2000 or > 2100)
        {
            return BadRequest(new ProblemDetails { Title = "Indica um ano entre 2000 e 2100." });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var saldo = await (
            from utilizador in db.Utilizadores
            join saldoAnual in db.SaldosFerias on utilizador.Id equals saldoAnual.UtilizadorId
            where utilizador.IdContaMicrosoft == idContaMicrosoft && utilizador.Ativo && saldoAnual.Ano == ano
            select new
            {
                Saldo = saldoAnual,
                utilizador.DataAdmissao,
                DiasAjustados = db.AjustesSaldo
                    .Where(ajuste => ajuste.SaldoFeriasId == saldoAnual.Id)
                    .Select(ajuste => ajuste.Dias)
                    .ToList(),
                Pedidos = db.PedidosFerias
                    .Where(pedido => pedido.UtilizadorId == utilizador.Id && pedido.Ano == ano
                        && (pedido.Estado == Pendente || pedido.Estado == Aprovado))
                    .OrderBy(pedido => pedido.DataInicio)
                    .ThenBy(pedido => pedido.Id)
                    .Select(pedido => new PedidoSaldoResponse(
                        pedido.Id, pedido.DataInicio, pedido.DataFim, pedido.DiasUteis ?? 0, pedido.Estado))
                    .ToList()
            }).AsNoTracking().AsSingleQuery().SingleOrDefaultAsync(cancellationToken);

        if (saldo is null)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Ainda não existe saldo de férias para o ano pedido."
            });
        }

        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        var dataDisponibilidade = SaldosService.CalcularDataDisponibilidadeAnoAdmissao(saldo.DataAdmissao);
        var pendentes = saldo.Pedidos.Where(pedido => pedido.Estado == Pendente).ToArray();
        var aprovados = saldo.Pedidos.Where(pedido => pedido.Estado == Aprovado).ToArray();

        return Ok(new SaldoAnualResponse(
            ano,
            saldo.Saldo.DiasAtribuidos,
            saldo.Saldo.DiasTransitados,
            saldo.DiasAjustados.Sum(),
            pendentes.Sum(pedido => pedido.DiasUteis),
            aprovados.Sum(pedido => pedido.DiasUteis),
            saldo.Saldo.DiasDisponiveis,
            ano == saldo.DataAdmissao.Year && hoje < dataDisponibilidade ? dataDisponibilidade : null,
            pendentes,
            aprovados.Where(pedido => pedido.DataInicio >= hoje).ToArray()));
    }
}

public sealed record SaldoAnualResponse(
    short Ano,
    int DiasAtribuidos,
    int DiasTransitados,
    int DiasAjustados,
    int DiasPendentes,
    int DiasAprovados,
    int DiasDisponiveis,
    DateOnly? DiasDoAnoDeAdmissaoDisponiveisAPartirDe,
    IReadOnlyList<PedidoSaldoResponse> PedidosPendentes,
    IReadOnlyList<PedidoSaldoResponse> ProximasFerias);

public sealed record PedidoSaldoResponse(int Id, DateOnly DataInicio, DateOnly DataFim, int DiasUteis, byte Estado);

public sealed record SaldoColaboradorResponse(int ColaboradorId, string Nome, short Ano, TotaisSaldoEquipaResponse? Saldo);

public sealed record TotaisSaldoEquipaResponse(
    int DiasAtribuidos, int DiasTransitados, int DiasAjustados, int DiasPendentes, int DiasAprovados, int DiasDisponiveis);
