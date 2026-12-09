using System.ComponentModel.DataAnnotations;
using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Models;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/cancelamentos")]
public sealed class CancelamentosController(HolidaysDbContext db, IConfiguration configuracao) : ControllerBase
{
    private const byte Pendente = 1;
    private const byte Aceite = 2;
    private const byte Rejeitado = 3;
    private const byte FeriasAprovadas = 3;
    private const byte FeriasCanceladas = 5;
    private const byte FeriasPendentes = 2;
    private const byte PerfilResponsavel = 2;
    private const byte PerfilAdministrador = 3;
    private const byte NotificacaoPedidoCancelado = 4;
    private const byte NotificacaoPedidoCancelamento = 6;
    private const byte NotificacaoAceite = 7;
    private const byte NotificacaoRejeitado = 8;
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    [HttpGet("/api/equipa/cancelamentos")]
    public async Task<ActionResult<List<CancelamentoEquipaResponse>>> Listar(
        [FromQuery, Range(1, 4)] byte? estado, CancellationToken cancellationToken)
    {
        var autorId = await ObterAutorIdAsync(cancellationToken);
        if (autorId is null)
        {
            return Forbid();
        }

        var hoje = DataLisboa(DateTime.UtcNow);
        var pedidos = await (
            from cancelamento in db.PedidosCancelamento
            join pedido in db.PedidosFerias on cancelamento.PedidoFeriasId equals pedido.Id
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            where pedido.UtilizadorId != autorId && cancelamento.ResponsavelId == autorId
                && (estado == null || cancelamento.Estado == estado)
            orderby (cancelamento.Estado == Pendente) descending, pedido.DataInicio, cancelamento.Id
            select new CancelamentoEquipaResponse(cancelamento.Id, pedido.Id, titular.Id, titular.Nome,
                pedido.DataInicio, pedido.DataFim, cancelamento.Estado, cancelamento.Motivo,
                EF.Functions.DateDiffDay(hoje, pedido.DataInicio)))
            .ToListAsync(cancellationToken);

        return Ok(pedidos);
    }

    [HttpPost("{id:int}/aceitar")]
    public Task<IActionResult> Aceitar(int id, CancellationToken cancellationToken)
    {
        return DecidirAsync(id, Aceite, null, cancellationToken);
    }

    [HttpPost("{id:int}/rejeitar")]
    public Task<IActionResult> Rejeitar(int id, MotivoDecisaoRequest pedido, CancellationToken cancellationToken)
    {
        return DecidirAsync(id, Rejeitado, pedido.Motivo.Trim(), cancellationToken);
    }

    private async Task<IActionResult> DecidirAsync(
        int id, byte decisao, string? motivo, CancellationToken cancellationToken)
    {
        var autorId = await ObterAutorIdAsync(cancellationToken);
        if (autorId is null)
        {
            return Forbid();
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        var atribuido = db.PedidosCancelamento.Where(c => c.Id == id &&
            c.ResponsavelId == autorId &&
            db.PedidosFerias.Any(p => p.Id == c.PedidoFeriasId && p.UtilizadorId != autorId));
        var atual = await (
            from cancelamento in atribuido
            join pedido in db.PedidosFerias on cancelamento.PedidoFeriasId equals pedido.Id
            select new { pedido.Id, pedido.UtilizadorId, pedido.Ano, pedido.DiasUteis, pedido.DataInicio, cancelamento.Estado })
            .SingleOrDefaultAsync(cancellationToken);
        if (atual is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de cancelamento não encontrado." });
        }

        var agora = DateTime.UtcNow;
        var hoje = DataLisboa(agora);
        if (atual.Estado != Pendente || (decisao == Aceite && atual.DataInicio <= hoje))
        {
            return Conflict(new ProblemDetails { Title = "O cancelamento já não pode receber esta decisão." });
        }

        if (decisao == Aceite)
        {
            var feriasAlteradas = await db.PedidosFerias
                .Where(p => p.Id == atual.Id && p.Estado == FeriasAprovadas && p.DataInicio > hoje &&
                    p.Ano == atual.Ano && p.DiasUteis == atual.DiasUteis)
                .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Estado, FeriasCanceladas), cancellationToken);
            if (feriasAlteradas == 0 || atual.DiasUteis is not int dias)
            {
                return Conflict(new ProblemDetails { Title = "As férias já não podem ser canceladas." });
            }

            var saldos = await db.SaldosFerias.Where(s => s.UtilizadorId == atual.UtilizadorId && s.Ano == atual.Ano)
                .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.DiasDisponiveis, s => s.DiasDisponiveis + dias),
                    cancellationToken);
            if (saldos == 0)
            {
                return Conflict(new ProblemDetails { Title = "O saldo do pedido não foi encontrado." });
            }

            db.HistoricosPedido.Add(new HistoricoPedido
            {
                PedidoFeriasId = atual.Id, EstadoAnterior = FeriasAprovadas, EstadoNovo = FeriasCanceladas,
                AutorId = autorId.Value
            });
        }

        var alterados = await atribuido.Where(c => c.Estado == Pendente)
            .ExecuteUpdateAsync(setters => setters.SetProperty(c => c.Estado, decisao)
                .SetProperty(c => c.DecididoEm, agora)
                .SetProperty(c => c.MotivoDecisao, motivo), cancellationToken);
        if (alterados == 0)
        {
            return Conflict(new ProblemDetails { Title = "O cancelamento deixou de estar pendente ou atribuído." });
        }

        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = atual.UtilizadorId,
            Tipo = decisao == Aceite ? NotificacaoAceite : NotificacaoRejeitado,
            PedidoCancelamentoId = id
        });
        await db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("/api/pedidos/{id:int}/cancelar")]
    public async Task<IActionResult> CancelarPendente(
        int id, [FromBody] CancelarPedidoRequest? pedido, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        var ferias = await (
            from periodo in db.PedidosFerias
            join titular in db.Utilizadores on periodo.UtilizadorId equals titular.Id
            where periodo.Id == id && titular.IdContaMicrosoft == conta && titular.Ativo
            select new { periodo.UtilizadorId, periodo.Estado, periodo.Ano, periodo.DiasUteis, periodo.ResponsavelId })
            .SingleOrDefaultAsync(cancellationToken);
        if (ferias is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        if (ferias.Estado != FeriasPendentes)
        {
            return Conflict(new ProblemDetails { Title = "Só podes cancelar diretamente um pedido pendente." });
        }

        if (ferias.DiasUteis is not int dias || ferias.ResponsavelId is not int responsavelPedidoId)
        {
            return Conflict(new ProblemDetails { Title = "O pedido pendente não tem os dados necessários para ser cancelado." });
        }

        var canceladas = await db.PedidosFerias
            .Where(p => p.Id == id && p.UtilizadorId == ferias.UtilizadorId &&
                p.Estado == FeriasPendentes && p.Ano == ferias.Ano && p.DiasUteis == dias &&
                p.ResponsavelId == responsavelPedidoId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Estado, FeriasCanceladas), cancellationToken);
        if (canceladas == 0)
        {
            return Conflict(new ProblemDetails { Title = "O pedido já foi decidido ou alterado." });
        }

        var saldoAtualizado = await db.SaldosFerias
            .Where(s => s.UtilizadorId == ferias.UtilizadorId && s.Ano == ferias.Ano)
            .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.DiasDisponiveis, s => s.DiasDisponiveis + dias),
                cancellationToken);
        if (saldoAtualizado == 0)
        {
            return Conflict(new ProblemDetails { Title = "O saldo de férias do pedido não foi encontrado." });
        }

        db.HistoricosPedido.Add(new HistoricoPedido
        {
            PedidoFeriasId = id,
            EstadoAnterior = FeriasPendentes,
            EstadoNovo = FeriasCanceladas,
            AutorId = ferias.UtilizadorId,
            Observacao = string.IsNullOrWhiteSpace(pedido?.Motivo) ? null : pedido.Motivo.Trim()
        });
        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = responsavelPedidoId,
            Tipo = NotificacaoPedidoCancelado,
            PedidoFeriasId = id
        });

        await db.SaveChangesAsync(cancellationToken);
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("/api/pedidos/{id:int}/solicitar-cancelamento")]
    public async Task<IActionResult> SolicitarCancelamento(
        int id, [FromBody] CancelarPedidoRequest? pedido, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        var ferias = await (
            from periodo in db.PedidosFerias
            join titular in db.Utilizadores on periodo.UtilizadorId equals titular.Id
            where periodo.Id == id && titular.IdContaMicrosoft == conta && titular.Ativo
            select new
            {
                periodo.UtilizadorId,
                periodo.Estado,
                periodo.DataInicio
            })
            .SingleOrDefaultAsync(cancellationToken);
        if (ferias is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        var hoje = DataLisboa(DateTime.UtcNow);
        if (ferias.Estado != FeriasAprovadas || ferias.DataInicio <= hoje)
        {
            return Conflict(new ProblemDetails { Title = "Só podes solicitar o cancelamento de férias aprovadas que ainda não começaram." });
        }

        if (string.IsNullOrWhiteSpace(pedido?.Motivo))
        {
            return BadRequest(new ProblemDetails { Title = "Indica o motivo para pedir o cancelamento de férias aprovadas." });
        }

        var responsavelId = await EncaminhamentoFerias.ObterResponsavelAsync(
            db, configuracao, ferias.UtilizadorId, hoje, cancellationToken);
        if (responsavelId is null)
        {
            return Conflict(new ProblemDetails { Title = "Não há um responsável ou aprovador por defeito válido." });
        }

        var cancelamento = new PedidoCancelamento
        {
            PedidoFeriasId = id,
            ResponsavelId = responsavelId.Value,
            Motivo = pedido.Motivo.Trim()
        };
        db.PedidosCancelamento.Add(cancelamento);

        // Bloqueia o pedido enquanto verifica e grava o cancelamento. Uma decisão concorrente
        // pode fechar as férias entre a consulta inicial e o início da transação.
        var aprovado = await db.PedidosFerias
            .Where(p => p.Id == id && p.Estado == FeriasAprovadas &&
                p.DataInicio > hoje)
            .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Estado, FeriasAprovadas), cancellationToken);
        if (aprovado == 0)
        {
            return Conflict(new ProblemDetails { Title = "As férias já não podem ser canceladas." });
        }

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException erro) when (erro.InnerException is SqlException { Number: 2601 or 2627 })
        {
            return Conflict(new ProblemDetails { Title = "Já existe um cancelamento pendente para estas férias." });
        }

        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = responsavelId.Value,
            Tipo = NotificacaoPedidoCancelamento,
            PedidoCancelamentoId = cancelamento.Id
        });
        await db.SaveChangesAsync(cancellationToken);

        await transacao.CommitAsync(cancellationToken);
        return StatusCode(StatusCodes.Status201Created, new { cancelamento.Id });
    }

    private Task<int?> ObterAutorIdAsync(CancellationToken cancellationToken)
    {
        return Guid.TryParse(User.GetObjectId(), out var conta)
            ? db.Utilizadores.Where(u => u.IdContaMicrosoft == conta && u.Ativo &&
                    (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
                .Select(u => (int?)u.Id).SingleOrDefaultAsync(cancellationToken)
            : Task.FromResult<int?>(null);
    }

    private static DateOnly DataLisboa(DateTime utc)
    {
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, FusoLisboa));
    }
}

public sealed record CancelamentoEquipaResponse(
    int Id, int PedidoFeriasId, int ColaboradorId, string NomeColaborador,
    DateOnly DataInicio, DateOnly DataFim, byte Estado, string Motivo, int DiasAteInicio);

public sealed record CancelarPedidoRequest([StringLength(500)] string? Motivo);
