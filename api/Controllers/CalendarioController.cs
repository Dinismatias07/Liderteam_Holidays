using System.Globalization;
using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/calendario")]
public sealed class CalendarioController(HolidaysDbContext db, OpenHolidaysService openHolidays) : ControllerBase
{
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    private const byte Responsavel = 2;
    private const byte Administrador = 3;

    [HttpGet]
    public async Task<ActionResult<CalendarioFeriasResponse>> Consultar(
        [FromQuery] string mes, CancellationToken cancellationToken, [FromQuery] string ambito = "pessoal")
    {
        if (!DateOnly.TryParseExact($"{mes}-01", "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var inicio))
        {
            return BadRequest(new ProblemDetails { Title = "Indica o mês no formato AAAA-MM." });
        }

        if (ambito is not ("pessoal" or "equipa" or "organizacao"))
        {
            return BadRequest(new ProblemDetails { Title = "O âmbito deve ser pessoal, equipa ou organizacao." });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        var autor = await db.Utilizadores.Where(u => u.IdContaMicrosoft == conta && u.Ativo)
            .Select(u => new { u.Id, u.Perfil }).SingleOrDefaultAsync(cancellationToken);
        if (autor is null ||
            (ambito == "equipa" && autor.Perfil is not (Responsavel or Administrador)) ||
            (ambito == "organizacao" && autor.Perfil != Administrador))
        {
            return Forbid();
        }

        var fim = new DateOnly(inicio.Year, inicio.Month, DateTime.DaysInMonth(inicio.Year, inicio.Month));
        var ferias = await (
            from pedido in db.PedidosFerias
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            where pedido.DataInicio <= fim && pedido.DataFim >= inicio &&
                ((titular.Id == autor.Id && (pedido.Estado == Pendente || pedido.Estado == Aprovado)) ||
                 (pedido.Estado == Aprovado && (ambito == "organizacao" ||
                     (ambito == "equipa" && db.AtribuicoesResponsavel.Any(a =>
                         a.ColaboradorId == titular.Id && a.ResponsavelId == autor.Id && a.DataFim == null)))))
            orderby pedido.DataInicio, pedido.Id
            select new FeriasCalendarioResponse(
                pedido.Id, titular.Id, titular.Nome, pedido.DataInicio, pedido.DataFim, pedido.Estado))
            .ToListAsync(cancellationToken);

        var feriados = await openHolidays.ObterAsync(inicio, fim, cancellationToken);
        return Ok(new CalendarioFeriasResponse(mes, ambito, ferias, feriados is not null,
            feriados is null ? "Feriados indisponíveis." : "", feriados ?? []));
    }
}

public sealed record CalendarioFeriasResponse(
    string Mes, string Ambito, IReadOnlyList<FeriasCalendarioResponse> Ferias,
    bool FeriadosDisponiveis, string MensagemFeriados, IReadOnlyList<FeriadoCalendario> Feriados);

public sealed record FeriasCalendarioResponse(
    int Id, int ColaboradorId, string Nome, DateOnly DataInicio, DateOnly DataFim, byte Estado);
