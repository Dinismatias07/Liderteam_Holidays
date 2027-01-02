using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

// Este controlador permite consultar o saldo pessoal e os saldos da equipa.
[ApiController]
[Authorize]
[Route("api/me/saldos")]
public sealed class SaldosController(HolidaysDbContext db) : ControllerBase
{
    // Os códigos de estado permitem separar os dias pendentes dos já aprovados.
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    // Usamos a hora de Lisboa para determinar a data de hoje.
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    // Devolve os saldos dos colaboradores que estão a cargo de quem fez a consulta.
    [HttpGet("/api/equipa/saldos")]
    public async Task<ActionResult<List<SaldoColaboradorResponse>>> ConsultarEquipa(
        [FromQuery] short ano, CancellationToken cancellationToken)
    {
        // Aceitamos apenas os anos de 2000 a 2100.
        if (ano is < 2000 or > 2100)
        {
            return BadRequest(new ProblemDetails { Title = "Indica um ano entre 2000 e 2100." });
        }

        // Obtemos o identificador da conta Microsoft a partir da sessão.
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        // Confirmamos que a conta está ativa e pertence a um responsável ou administrador.
        var responsavelId = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo && (u.Perfil == 2 || u.Perfil == 3))
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
        if (responsavelId is null)
        {
            return Forbid();
        }

        // Procuramos os colaboradores que ainda têm este responsável.
        var saldos = await (
            from colaborador in db.Utilizadores
            where db.AtribuicoesResponsavel.Any(a => a.ColaboradorId == colaborador.Id &&
                a.ResponsavelId == responsavelId && a.DataFim == null)
            join saldo in db.SaldosFerias.Where(s => s.Ano == ano) on colaborador.Id equals saldo.UtilizadorId into saldosAnuais
            // O DefaultIfEmpty mantém na lista quem ainda não tem saldo para o ano pedido.
            from saldo in saldosAnuais.DefaultIfEmpty()
            orderby colaborador.Nome, colaborador.Id
            select new SaldoColaboradorResponse(colaborador.Id, colaborador.Nome, ano,
                // Quando existe saldo, juntamos os dias atribuídos, os ajustes e os totais por estado.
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

    // Consulta o saldo do utilizador que iniciou sessão para o ano indicado.
    [HttpGet("{ano}")]
    public async Task<ActionResult<SaldoAnualResponse>> Consultar(short ano, CancellationToken cancellationToken)
    {
        if (ano is < 2000 or > 2100)
        {
            return BadRequest(new ProblemDetails { Title = "Indica um ano entre 2000 e 2100." });
        }

        // Identificamos o titular do saldo através da conta Microsoft.
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        // Procuramos o saldo anual e a data de admissão do utilizador.
        var saldo = await (
            from utilizador in db.Utilizadores
            join saldoAnual in db.SaldosFerias on utilizador.Id equals saldoAnual.UtilizadorId
            where utilizador.IdContaMicrosoft == idContaMicrosoft && utilizador.Ativo && saldoAnual.Ano == ano
            select new
            {
                Saldo = saldoAnual,
                utilizador.DataAdmissao,
                // Recolhemos os dias acrescentados ou retirados através de ajustes.
                DiasAjustados = db.AjustesSaldo
                    .Where(ajuste => ajuste.SaldoFeriasId == saldoAnual.Id)
                    .Select(ajuste => ajuste.Dias)
                    .ToList(),
                // Consultamos os pedidos pendentes e aprovados por ordem de início.
                Pedidos = db.PedidosFerias
                    .Where(pedido => pedido.UtilizadorId == utilizador.Id && pedido.Ano == ano
                        && (pedido.Estado == Pendente || pedido.Estado == Aprovado))
                    .OrderBy(pedido => pedido.DataInicio)
                    .ThenBy(pedido => pedido.Id)
                    .Select(pedido => new PedidoSaldoResponse(
                        pedido.Id, pedido.DataInicio, pedido.DataFim, pedido.DiasUteis ?? 0, pedido.Estado))
                    .ToList()
            }).AsNoTracking().AsSingleQuery().SingleOrDefaultAsync(cancellationToken);

        // O código 404 indica que ainda não existe saldo para o ano escolhido.
        if (saldo is null)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Ainda não existe saldo de férias para o ano pedido."
            });
        }

        // A data de hoje permite saber que férias ainda estão por iniciar.
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        // Calculamos a partir de quando é possível usar os dias do ano de admissão.
        var dataDisponibilidade = SaldosService.CalcularDataDisponibilidadeAnoAdmissao(saldo.DataAdmissao);
        // Separamos os pedidos por estado para somar os dias úteis de cada grupo.
        var pendentes = saldo.Pedidos.Where(pedido => pedido.Estado == Pendente).ToArray();
        var aprovados = saldo.Pedidos.Where(pedido => pedido.Estado == Aprovado).ToArray();

        // Enviamos os totais do ano e os pedidos que aparecem na página inicial.
        return Ok(new SaldoAnualResponse(
            ano,
            saldo.Saldo.DiasAtribuidos,
            saldo.Saldo.DiasTransitados,
            saldo.DiasAjustados.Sum(),
            pendentes.Sum(pedido => pedido.DiasUteis),
            aprovados.Sum(pedido => pedido.DiasUteis),
            saldo.Saldo.DiasDisponiveis,
            // Só enviamos a data de disponibilidade se o utilizador ainda tiver de esperar.
            ano == saldo.DataAdmissao.Year && hoje < dataDisponibilidade ? dataDisponibilidade : null,
            pendentes,
            // Nas próximas férias incluímos os pedidos aprovados que começam hoje ou mais tarde.
            aprovados.Where(pedido => pedido.DataInicio >= hoje)
                // A diferença entre as datas indica quantos dias faltam para as férias.
                .Select(pedido => pedido with { DiasAteInicio = pedido.DataInicio.DayNumber - hoje.DayNumber })
                .ToArray()));
    }
}

// Dados do saldo pessoal, incluindo os pedidos pendentes e as próximas férias.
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

// Dados de cada pedido apresentado no resumo do saldo.
public sealed record PedidoSaldoResponse(int Id, DateOnly DataInicio, DateOnly DataFim, int DiasUteis, byte Estado)
{
    // Esta contagem só é preenchida para as próximas férias.
    public int? DiasAteInicio { get; init; }
}

// Cada colaborador pode ter um saldo ou ainda estar sem saldo atribuído.
public sealed record SaldoColaboradorResponse(int ColaboradorId, string Nome, short Ano, TotaisSaldoEquipaResponse? Saldo);

// O resumo da equipa mostra os totais de cada colaborador para o ano escolhido.
public sealed record TotaisSaldoEquipaResponse(
    int DiasAtribuidos, int DiasTransitados, int DiasAjustados, int DiasPendentes, int DiasAprovados, int DiasDisponiveis);
