using System.ComponentModel.DataAnnotations;
using System.Data;
using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Models;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/pedidos")]
public sealed class PedidosFeriasController(
    HolidaysDbContext db, IConfiguration configuracao, OpenHolidaysService openHolidays) : ControllerBase
{
    private const byte Rascunho = 1;
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    private const byte Rejeitado = 4;
    private const byte NotificacaoPedidoAprovado = 2;
    private const byte NotificacaoPedidoRejeitado = 3;
    private const byte NotificacaoNovoPedido = 1;
    private const byte PerfilResponsavel = 2;
    private const byte PerfilAdministrador = 3;
    private const byte CancelamentoPendente = 1;
    private const int LimiteDiasAprovadosAno = 30;
    private const string MensagemDatasInvalidas =
        "Indica datas por ordem, dentro do mesmo ano, no ano atual ou no seguinte.";
    private const string MensagemFeriadosIndisponiveis =
        "Não foi possível confirmar os feriados. Tenta novamente mais tarde.";
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    [HttpPost("calculo")]
    [ProducesResponseType<CalculoDiasResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<CalculoDiasResponse>> CalcularDias(
        CalculoDiasRequest pedido, CancellationToken cancellationToken)
    {
        if (pedido.DataFim < pedido.DataInicio)
        {
            return BadRequest(new ProblemDetails { Title = "A data final deve ser igual ou posterior à inicial." });
        }

        var feriados = await openHolidays.ObterAsync(pedido.DataInicio, pedido.DataFim, cancellationToken);
        if (feriados is null)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
        }

        var dias = CalculoDiasUteisService.Calcular(pedido.DataInicio, pedido.DataFim, feriados);
        return Ok(new CalculoDiasResponse(pedido.DataInicio, pedido.DataFim, dias, feriados));
    }

    [HttpGet("/api/me/pedidos")]
    public async Task<ActionResult<List<PedidoFeriasListaResponse>>> ListarMeusPedidos(
        [FromQuery, Range(1, 5)] byte? estado,
        [FromQuery, Range(2000, 2100)] short? ano,
        [FromQuery] DateOnly? de,
        [FromQuery] DateOnly? ate,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        if (de.HasValue && ate.HasValue && de.Value > ate.Value)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "A data final do filtro deve ser igual ou posterior à data inicial."
            });
        }

        var pedidos = await (
            from pedido in db.PedidosFerias
            join utilizador in db.Utilizadores on pedido.UtilizadorId equals utilizador.Id
            where utilizador.IdContaMicrosoft == idContaMicrosoft && utilizador.Ativo
                && (estado == null || pedido.Estado == estado)
                && (ano == null || pedido.Ano == ano)
                && (de == null || pedido.DataFim >= de)
                && (ate == null || pedido.DataInicio <= ate)
            orderby pedido.CriadoEm descending, pedido.Id descending
            select new PedidoFeriasListaResponse(
                pedido.Id,
                pedido.DataInicio,
                pedido.DataFim,
                pedido.Estado,
                pedido.DiasUteis,
                db.PedidosCancelamento.Any(cancelamento =>
                    cancelamento.PedidoFeriasId == pedido.Id && cancelamento.Estado == CancelamentoPendente)))
            .ToListAsync(cancellationToken);

        return Ok(pedidos);
    }

    [HttpGet("/api/equipa/pedidos")]
    public async Task<ActionResult<List<PedidoEquipaResponse>>> ListarPedidosEquipa(
        [FromQuery, Range(1, int.MaxValue)] int? colaboradorId,
        [FromQuery, Range(1, 5)] byte? estado,
        [FromQuery] DateOnly? de,
        [FromQuery] DateOnly? ate,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var autor = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == idContaMicrosoft && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => new { u.Id, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (autor is null)
        {
            return Forbid();
        }

        if (de.HasValue && ate.HasValue && de.Value > ate.Value)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "A data final do filtro deve ser igual ou posterior à data inicial."
            });
        }

        var pedidos = await (
            from pedido in db.PedidosFerias
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            join saldo in db.SaldosFerias on new { pedido.UtilizadorId, pedido.Ano }
                equals new { saldo.UtilizadorId, saldo.Ano }
            where pedido.UtilizadorId != autor.Id && pedido.Estado != Rascunho
                && (titular.Perfil == PerfilResponsavel
                    ? autor.Perfil == PerfilAdministrador
                    : pedido.ResponsavelId == autor.Id)
                && (colaboradorId == null || pedido.UtilizadorId == colaboradorId)
                && (estado == null || pedido.Estado == estado)
                && (de == null || pedido.DataFim >= de)
                && (ate == null || pedido.DataInicio <= ate)
            orderby (pedido.Estado == Pendente) descending, pedido.CriadoEm, pedido.Id
            select new PedidoEquipaResponse(
                pedido.Id, titular.Id, titular.Nome, pedido.DataInicio, pedido.DataFim,
                pedido.Estado, pedido.DiasUteis, saldo.DiasDisponiveis,
                (from ausencia in db.PedidosFerias
                 join colega in db.Utilizadores on ausencia.UtilizadorId equals colega.Id
                 where colega.Id != titular.Id && ausencia.Estado == Aprovado
                     && ausencia.DataInicio <= pedido.DataFim && ausencia.DataFim >= pedido.DataInicio
                     && db.AtribuicoesResponsavel.Any(atribuicao =>
                         atribuicao.ColaboradorId == colega.Id &&
                         atribuicao.ResponsavelId == (titular.Perfil == PerfilResponsavel ? titular.Id : pedido.ResponsavelId)
                         && atribuicao.DataFim == null)
                 orderby ausencia.DataInicio, ausencia.Id
                 select new AusenciaEquipaResponse(colega.Id, colega.Nome, ausencia.DataInicio, ausencia.DataFim))
                .ToList()))
            .ToListAsync(cancellationToken);

        return Ok(pedidos);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PedidoFeriasDetalheResponse>> ConsultarPedido(
        int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var detalhe = await (
            from pedido in db.PedidosFerias
            join utilizador in db.Utilizadores on pedido.UtilizadorId equals utilizador.Id
            where pedido.Id == id && db.Utilizadores.Any(autor =>
                autor.IdContaMicrosoft == idContaMicrosoft && autor.Ativo &&
                (autor.Id == utilizador.Id || (pedido.Estado != Rascunho &&
                    (autor.Perfil == PerfilAdministrador ||
                        (autor.Perfil == PerfilResponsavel && pedido.ResponsavelId == autor.Id)))))
            select new PedidoFeriasDetalheResponse(
                pedido.Id,
                pedido.DataInicio,
                pedido.DataFim,
                pedido.Estado,
                pedido.DiasUteis,
                pedido.Observacao,
                db.HistoricosPedido
                    .Where(registo => registo.PedidoFeriasId == pedido.Id)
                    .OrderBy(registo => registo.OcorridoEm)
                    .ThenBy(registo => registo.Id)
                    .Select(registo => new HistoricoPedidoResponse(
                        registo.EstadoAnterior,
                        registo.EstadoNovo,
                        registo.AutorId,
                        registo.OcorridoEm,
                        registo.Observacao))
                    .ToList()))
            .SingleOrDefaultAsync(cancellationToken);

        if (detalhe is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        return Ok(detalhe);
    }

    [HttpPost("{id:int}/aprovar")]
    public Task<IActionResult> Aprovar(int id, CancellationToken cancellationToken)
        => DecidirAsync(id, Aprovado, null, cancellationToken);

    [HttpPost("{id:int}/rejeitar")]
    public Task<IActionResult> Rejeitar(
        int id, MotivoDecisaoRequest pedido, CancellationToken cancellationToken)
        => DecidirAsync(id, Rejeitado, pedido.Motivo.Trim(), cancellationToken);

    private async Task<IActionResult> DecidirAsync(
        int id, byte decisao, string? motivo, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        var autor = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => new { u.Id, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (autor is null)
        {
            return Forbid();
        }

        var pedido = from p in db.PedidosFerias
                     join titular in db.Utilizadores on p.UtilizadorId equals titular.Id
                     where p.Id == id && p.Estado != Rascunho && p.UtilizadorId != autor.Id
                         && (titular.Perfil == PerfilResponsavel
                             ? autor.Perfil == PerfilAdministrador
                             : p.ResponsavelId == autor.Id)
                     select p;
        var atual = await pedido
            .Select(p => new { p.UtilizadorId, p.Ano, p.DataInicio, p.DataFim, p.DiasUteis, p.Estado })
            .SingleOrDefaultAsync(cancellationToken);
        if (atual is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        if (atual.Estado != Pendente || atual.DiasUteis is not int dias)
        {
            return Conflict(new ProblemDetails { Title = "O pedido já não está pendente." });
        }

        if (decisao == Aprovado)
        {
            var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
            if (atual.DataInicio <= hoje)
            {
                return Conflict(new ProblemDetails
                {
                    Title = "Não podes aprovar um pedido cuja data de início já passou. O pedido pode ser rejeitado."
                });
            }

            var feriados = await openHolidays.ObterAsync(atual.DataInicio, atual.DataFim, cancellationToken);
            if (feriados is null)
            {
                return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
            }

            var diasRecalculados = CalculoDiasUteisService.Calcular(atual.DataInicio, atual.DataFim, feriados);
            if (diasRecalculados != dias)
            {
                return Conflict(new ProblemDetails
                {
                    Title = "O número de dias úteis mudou desde a submissão. O titular deve corrigir o pedido.",
                    Extensions = { ["diasReservados"] = dias, ["diasRecalculados"] = diasRecalculados }
                });
            }
        }

        await using var transacao = await db.Database.BeginTransactionAsync(
            decisao == Aprovado ? IsolationLevel.Serializable : IsolationLevel.ReadCommitted,
            cancellationToken);

        if (decisao == Aprovado)
        {
            var diasJaAprovados = await db.PedidosFerias
                .Where(p => p.UtilizadorId == atual.UtilizadorId && p.Ano == atual.Ano &&
                    p.Estado == Aprovado && p.Id != id)
                .SumAsync(p => p.DiasUteis ?? 0, cancellationToken);
            if (diasJaAprovados + dias > LimiteDiasAprovadosAno)
            {
                return Conflict(new ProblemDetails
                {
                    Title = $"A aprovação ultrapassaria o limite de {LimiteDiasAprovadosAno} dias úteis de férias aprovados no ano.",
                    Extensions =
                    {
                        ["diasJaAprovados"] = diasJaAprovados,
                        ["diasDoPedido"] = dias,
                        ["limiteAnual"] = LimiteDiasAprovadosAno
                    }
                });
            }
        }

        var alterados = await pedido.Where(p => p.Estado == Pendente && p.Ano == atual.Ano &&
                p.DataInicio == atual.DataInicio && p.DataFim == atual.DataFim && p.DiasUteis == dias)
            .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Estado, decisao), cancellationToken);
        if (alterados == 0)
        {
            return Conflict(new ProblemDetails { Title = "O pedido já recebeu uma decisão." });
        }

        if (decisao == Rejeitado)
        {
            var saldos = await db.SaldosFerias.Where(s => s.UtilizadorId == atual.UtilizadorId && s.Ano == atual.Ano)
                .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.DiasDisponiveis, s => s.DiasDisponiveis + dias),
                    cancellationToken);
            if (saldos == 0)
            {
                return Conflict(new ProblemDetails { Title = "O saldo do pedido não foi encontrado." });
            }
        }

        db.HistoricosPedido.Add(new HistoricoPedido
        {
            PedidoFeriasId = id, EstadoAnterior = Pendente, EstadoNovo = decisao,
            AutorId = autor.Id, Observacao = motivo
        });
        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = atual.UtilizadorId,
            Tipo = decisao == Aprovado ? NotificacaoPedidoAprovado : NotificacaoPedidoRejeitado,
            PedidoFeriasId = id
        });
        await db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:int}/submeter")]
    public async Task<IActionResult> Submeter(int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        var titular = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo)
            .Select(u => new { u.Id, u.DataAdmissao, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (titular is null)
        {
            return Forbid();
        }

        var pedidos = db.PedidosFerias.Where(p => p.UtilizadorId == titular.Id);
        var pedido = await pedidos.AsNoTracking().SingleOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (pedido is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        if (pedido.Estado != Rascunho)
        {
            return Conflict(new ProblemDetails { Title = "Só podes submeter um rascunho." });
        }

        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        if (!DatasValidasParaRascunho(pedido.DataInicio, pedido.DataFim) ||
            pedido.DataInicio < hoje || pedido.DataInicio < titular.DataAdmissao)
        {
            return BadRequest(new ProblemDetails { Title = "O pedido deve começar hoje ou depois, após a admissão." });
        }

        if (pedido.Ano == titular.DataAdmissao.Year &&
            pedido.DataInicio < SaldosService.CalcularDataDisponibilidadeAnoAdmissao(titular.DataAdmissao))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "As férias do ano de admissão só podem começar após seis meses de contrato."
            });
        }

        var feriados = await openHolidays.ObterAsync(pedido.DataInicio, pedido.DataFim, cancellationToken);
        if (feriados is null)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
        }

        var dias = CalculoDiasUteisService.Calcular(pedido.DataInicio, pedido.DataFim, feriados);
        if (dias == 0)
        {
            return BadRequest(new ProblemDetails { Title = "O pedido deve incluir pelo menos um dia útil." });
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        // A base exige um responsável no pedido submetido. Para titulares responsáveis,
        // o perfil de administrador determina quem pode decidir, independentemente deste ID.
        var responsavelId = titular.Perfil == PerfilResponsavel
            ? await db.Utilizadores
                .Where(u => u.Ativo && u.Perfil == PerfilAdministrador && u.Id != titular.Id)
                .OrderBy(u => u.Id)
                .Select(u => (int?)u.Id)
                .FirstOrDefaultAsync(cancellationToken)
            : await EncaminhamentoFerias.ObterResponsavelAsync(
                db, configuracao, titular.Id, hoje, cancellationToken);
        if (responsavelId is null)
        {
            return Conflict(new ProblemDetails { Title = "Não há um responsável ou aprovador por defeito válido." });
        }

        var reservas = await db.SaldosFerias
            .Where(s => s.UtilizadorId == titular.Id && s.Ano == pedido.Ano && s.DiasDisponiveis >= dias)
            .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.DiasDisponiveis, s => s.DiasDisponiveis - dias),
                cancellationToken);
        if (reservas == 0)
        {
            return Conflict(new ProblemDetails { Title = "Saldo de férias insuficiente ou indisponível." });
        }

        var sobreposto = await pedidos.AnyAsync(p => p.Id != id &&
            (p.Estado == Pendente || p.Estado == Aprovado) &&
            p.DataInicio <= pedido.DataFim && p.DataFim >= pedido.DataInicio, cancellationToken);
        if (sobreposto)
        {
            return Conflict(new ProblemDetails { Title = "Já existe um pedido pendente ou aprovado para estas datas." });
        }

        var alterados = await pedidos.Where(p => p.Id == id && p.Estado == Rascunho && p.Ano == pedido.Ano &&
                p.DataInicio == pedido.DataInicio && p.DataFim == pedido.DataFim)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(p => p.ResponsavelId, responsavelId)
                .SetProperty(p => p.DiasUteis, dias)
                .SetProperty(p => p.Estado, Pendente), cancellationToken);
        if (alterados == 0)
        {
            return Conflict(new ProblemDetails { Title = "O rascunho foi alterado. Consulta o pedido e tenta novamente." });
        }

        db.HistoricosPedido.Add(new HistoricoPedido
        {
            PedidoFeriasId = id, EstadoAnterior = Rascunho, EstadoNovo = Pendente, AutorId = titular.Id
        });
        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = responsavelId.Value,
            Tipo = NotificacaoNovoPedido,
            PedidoFeriasId = id
        });
        await db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<RascunhoFeriasResponse>> EditarRascunho(
        int id, CriarRascunhoRequest pedido, CancellationToken cancellationToken)
    {
        var inicio = pedido.DataInicio!.Value;
        var fim = pedido.DataFim!.Value;
        if (!DatasValidasParaRascunho(inicio, fim))
        {
            return BadRequest(new ProblemDetails { Title = MensagemDatasInvalidas });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var pedidosDoTitular = db.PedidosFerias.Where(p => p.Id == id &&
            db.Utilizadores.Any(u => u.Id == p.UtilizadorId && u.IdContaMicrosoft == idContaMicrosoft && u.Ativo));

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        var atual = await pedidosDoTitular
            .Select(p => new { p.UtilizadorId, p.Ano, p.Estado })
            .SingleOrDefaultAsync(cancellationToken);
        if (atual is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        if (atual.Estado != Rascunho)
        {
            return RascunhoJaAlterado(atual.Estado);
        }

        var ano = (short)inicio.Year;
        if (ano != atual.Ano)
        {
            await SaldosService.ObterOuCriarSaldoAnualAsync(db, atual.UtilizadorId, ano, cancellationToken);
        }

        var alterados = await pedidosDoTitular.Where(p => p.Estado == Rascunho)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(p => p.Ano, ano)
                .SetProperty(p => p.DataInicio, inicio)
                .SetProperty(p => p.DataFim, fim)
                .SetProperty(p => p.Observacao, pedido.Observacao), cancellationToken);
        if (alterados == 0)
        {
            var estado = await pedidosDoTitular.Select(p => (byte?)p.Estado)
                .SingleOrDefaultAsync(cancellationToken);
            if (estado is null)
            {
                return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
            }

            return RascunhoJaAlterado(estado.Value);
        }

        await transacao.CommitAsync(cancellationToken);
        return Ok(new RascunhoFeriasResponse(id, inicio, fim, Rascunho, pedido.Observacao));
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> EliminarRascunho(int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var pedidosDoTitular = db.PedidosFerias.Where(p => p.Id == id &&
            db.Utilizadores.Any(u => u.Id == p.UtilizadorId && u.IdContaMicrosoft == idContaMicrosoft && u.Ativo));

        var eliminados = await pedidosDoTitular.Where(p => p.Estado == Rascunho)
            .ExecuteDeleteAsync(cancellationToken);
        if (eliminados > 0)
        {
            return NoContent();
        }

        var estado = await pedidosDoTitular.Select(p => (byte?)p.Estado)
            .SingleOrDefaultAsync(cancellationToken);
        if (estado is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        return Conflict(new ProblemDetails
        {
            Title = "Só podes eliminar pedidos em rascunho.",
            Extensions = { ["estado"] = estado.Value }
        });
    }

    [HttpPost]
    [ProducesResponseType<RascunhoFeriasResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<RascunhoFeriasResponse>> CriarRascunho(
        CriarRascunhoRequest pedido, CancellationToken cancellationToken)
    {
        var inicio = pedido.DataInicio!.Value;
        var fim = pedido.DataFim!.Value;
        if (!DatasValidasParaRascunho(inicio, fim))
        {
            return BadRequest(new ProblemDetails { Title = MensagemDatasInvalidas });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        var utilizadorId = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == idContaMicrosoft && u.Ativo)
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        var ano = (short)inicio.Year;
        await SaldosService.ObterOuCriarSaldoAnualAsync(db, utilizadorId.Value, ano, cancellationToken);

        var rascunho = new PedidoFerias
        {
            UtilizadorId = utilizadorId.Value,
            Ano = ano,
            DataInicio = inicio,
            DataFim = fim,
            Observacao = pedido.Observacao
        };
        db.PedidosFerias.Add(rascunho);
        await db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new RascunhoFeriasResponse(
            rascunho.Id, inicio, fim, rascunho.Estado, rascunho.Observacao));
    }

    private static bool DatasValidasParaRascunho(DateOnly inicio, DateOnly fim)
    {
        var anoAtual = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa).Year;
        return fim >= inicio && inicio.Year == fim.Year && (inicio.Year == anoAtual || inicio.Year == anoAtual + 1);
    }

    private ConflictObjectResult RascunhoJaAlterado(byte estado)
    {
        return Conflict(new ProblemDetails
        {
            Title = "Só podes editar pedidos em rascunho.",
            Extensions = { ["estado"] = estado }
        });
    }
}

public sealed record CriarRascunhoRequest(
    [Required] DateOnly? DataInicio,
    [Required] DateOnly? DataFim,
    [StringLength(500)] string? Observacao);

public sealed record CalculoDiasRequest([Required] DateOnly DataInicio, [Required] DateOnly DataFim);

public sealed record CalculoDiasResponse(
    DateOnly DataInicio, DateOnly DataFim, int DiasUteis, IReadOnlyList<FeriadoCalendario> Feriados);

public sealed record RascunhoFeriasResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, string? Observacao);

public sealed record PedidoFeriasListaResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis, bool TemCancelamentoPendente);

public sealed record PedidoEquipaResponse(
    int Id, int ColaboradorId, string NomeColaborador, DateOnly DataInicio, DateOnly DataFim,
    byte Estado, int? DiasUteis, int DiasDisponiveis, IReadOnlyList<AusenciaEquipaResponse> AusenciasDaEquipa);

public sealed record AusenciaEquipaResponse(
    int ColaboradorId, string NomeColaborador, DateOnly DataInicio, DateOnly DataFim);

public sealed record PedidoFeriasDetalheResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis, string? Observacao,
    IReadOnlyList<HistoricoPedidoResponse> Historico);

public sealed record HistoricoPedidoResponse(
    byte EstadoAnterior, byte EstadoNovo, int AutorId, DateTime OcorridoEm, string? Observacao);

public sealed record MotivoDecisaoRequest([Required, StringLength(500)] string Motivo);
