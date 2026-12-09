using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/equipa")]
public sealed class EquipaController(HolidaysDbContext db) : ControllerBase
{
    private const byte PerfilResponsavel = 2;
    private const byte PerfilAdministrador = 3;
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    [HttpGet]
    public async Task<ActionResult<List<ColaboradorEquipaResponse>>> Consultar(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var responsavelId = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == idContaMicrosoft && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
        if (responsavelId is null)
        {
            return Forbid();
        }

        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        var ano = (short)hoje.Year;
        var equipa = await db.Utilizadores
            .Where(colaborador => db.AtribuicoesResponsavel.Any(atribuicao =>
                atribuicao.ColaboradorId == colaborador.Id && atribuicao.ResponsavelId == responsavelId
                && atribuicao.DataFim == null))
            .OrderBy(colaborador => colaborador.Nome)
            .ThenBy(colaborador => colaborador.Id)
            .Select(colaborador => new
            {
                colaborador.Id,
                colaborador.Nome,
                DiasDisponiveis = db.SaldosFerias
                    .Where(saldo => saldo.UtilizadorId == colaborador.Id && saldo.Ano == ano)
                    .Select(saldo => (int?)saldo.DiasDisponiveis)
                    .FirstOrDefault(),
                Pedidos = db.PedidosFerias
                    .Where(pedido => pedido.UtilizadorId == colaborador.Id &&
                        (pedido.Estado == Pendente || (pedido.Estado == Aprovado && pedido.DataInicio >= hoje)))
                    .OrderBy(pedido => pedido.DataInicio)
                    .ThenBy(pedido => pedido.Id)
                    .Select(pedido => new PedidoResumoEquipaResponse(
                        pedido.Id, pedido.DataInicio, pedido.DataFim, pedido.Estado, pedido.DiasUteis))
                    .ToList()
            })
            .ToListAsync(cancellationToken);

        return Ok(equipa.Select(colaborador => new ColaboradorEquipaResponse(
            colaborador.Id, colaborador.Nome, ano, colaborador.DiasDisponiveis,
            colaborador.Pedidos.Where(pedido => pedido.Estado == Pendente).ToArray(),
            colaborador.Pedidos.Where(pedido => pedido.Estado == Aprovado).ToArray())).ToList());
    }
}

public sealed record ColaboradorEquipaResponse(
    int Id, string Nome, short Ano, int? DiasDisponiveis,
    IReadOnlyList<PedidoResumoEquipaResponse> PedidosPendentes,
    IReadOnlyList<PedidoResumoEquipaResponse> ProximasFerias);

public sealed record PedidoResumoEquipaResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis);
