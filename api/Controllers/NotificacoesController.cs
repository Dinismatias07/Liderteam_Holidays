using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/me/notificacoes")]
public sealed class NotificacoesController(HolidaysDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<NotificacoesResponse>> Listar(
        [FromQuery] bool? porLer, CancellationToken cancellationToken)
    {
        var utilizadorId = await ObterUtilizadorIdAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        var consulta = db.Notificacoes.Where(n => n.DestinatarioId == utilizadorId);
        var naoLidas = await consulta.CountAsync(n => n.LidaEm == null, cancellationToken);
        if (porLer == true)
        {
            consulta = consulta.Where(n => n.LidaEm == null);
        }

        var notificacoes = await consulta
            .OrderByDescending(n => n.CriadaEm)
            .ThenByDescending(n => n.Id)
            .Select(n => new NotificacaoResponse(
                n.Id, n.Tipo, n.CriadaEm, n.LidaEm,
                n.PedidoFeriasId,
                n.PedidoFeriasId == null ? null : db.PedidosFerias
                    .Where(p => p.Id == n.PedidoFeriasId)
                    .Select(p => (DateOnly?)p.DataInicio).SingleOrDefault(),
                n.PedidoFeriasId == null ? null : db.PedidosFerias
                    .Where(p => p.Id == n.PedidoFeriasId)
                    .Select(p => (DateOnly?)p.DataFim).SingleOrDefault(),
                n.PedidoCancelamentoId,
                n.PedidoCancelamentoId == null ? null : db.PedidosCancelamento
                    .Where(c => c.Id == n.PedidoCancelamentoId)
                    .Select(c => (byte?)c.Estado).SingleOrDefault()))
            .ToListAsync(cancellationToken);

        return Ok(new NotificacoesResponse(naoLidas, notificacoes));
    }

    [HttpGet("contador")]
    public async Task<ActionResult<int>> ContarNaoLidas(CancellationToken cancellationToken)
    {
        var utilizadorId = await ObterUtilizadorIdAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        return Ok(await db.Notificacoes.CountAsync(
            n => n.DestinatarioId == utilizadorId && n.LidaEm == null, cancellationToken));
    }

    [HttpPost("{id:int}/lida")]
    public async Task<IActionResult> MarcarLida(int id, CancellationToken cancellationToken)
    {
        var utilizadorId = await ObterUtilizadorIdAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        var agora = DateTime.UtcNow;
        var atualizadas = await db.Notificacoes
            .Where(n => n.Id == id && n.DestinatarioId == utilizadorId && n.LidaEm == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(n => n.LidaEm, agora), cancellationToken);
        if (atualizadas == 0)
        {
            var existe = await db.Notificacoes.AnyAsync(
                n => n.Id == id && n.DestinatarioId == utilizadorId, cancellationToken);
            if (!existe)
            {
                return NotFound(new ProblemDetails { Title = "Notificação não encontrada." });
            }
        }

        return NoContent();
    }

    [HttpPost("lidas")]
    public async Task<IActionResult> MarcarTodasLidas(CancellationToken cancellationToken)
    {
        var utilizadorId = await ObterUtilizadorIdAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        var agora = DateTime.UtcNow;
        await db.Notificacoes
            .Where(n => n.DestinatarioId == utilizadorId && n.LidaEm == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(n => n.LidaEm, agora), cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Apagar(int id, CancellationToken cancellationToken)
    {
        var utilizadorId = await ObterUtilizadorIdAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        var apagadas = await db.Notificacoes
            .Where(n => n.Id == id && n.DestinatarioId == utilizadorId)
            .ExecuteDeleteAsync(cancellationToken);
        if (apagadas == 0)
        {
            return NotFound(new ProblemDetails { Title = "Notificação não encontrada." });
        }

        return NoContent();
    }

    private Task<int?> ObterUtilizadorIdAsync(CancellationToken cancellationToken)
    {
        return Guid.TryParse(User.GetObjectId(), out var conta)
            ? db.Utilizadores.Where(u => u.IdContaMicrosoft == conta && u.Ativo)
                .Select(u => (int?)u.Id).SingleOrDefaultAsync(cancellationToken)
            : Task.FromResult<int?>(null);
    }
}

public sealed record NotificacoesResponse(int NaoLidas, IReadOnlyList<NotificacaoResponse> Notificacoes);

public sealed record NotificacaoResponse(
    int Id, byte Tipo, DateTime CriadaEm, DateTime? LidaEm,
    int? PedidoFeriasId, DateOnly? DataInicio, DateOnly? DataFim,
    int? PedidoCancelamentoId, byte? EstadoCancelamento);
