using System.Globalization;
using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers;

// Este controlador devolve os dados do calendário de férias a utilizadores autenticados.
[ApiController]
[Authorize]
[Route("api/calendario")]
public sealed class CalendarioController(HolidaysDbContext db, OpenHolidaysService openHolidays) : ControllerBase
{
    // Estes são os códigos dos estados dos pedidos que aparecem no calendário.
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    // Estes perfis também podem consultar as férias de outras pessoas.
    private const byte Responsavel = 2;
    private const byte Administrador = 3;

    // A página do calendário pede os dados de um ano de cada vez.
    // O âmbito indica se a consulta é pessoal, da equipa ou da organização.
    [HttpGet("ano")]
    public async Task<ActionResult<CalendarioAnualResponse>> ConsultarAno(
        [FromQuery] int ano, CancellationToken cancellationToken, [FromQuery] string ambito = "pessoal")
    {
        // Verificamos se o ano e o âmbito recebidos são válidos.
        if (ano is < 2000 or > 2100 || ambito is not ("pessoal" or "equipa" or "organizacao"))
            return BadRequest(new ProblemDetails { Title = "Indica um ano entre 2000 e 2100 e um âmbito válido." });

        // Usamos o identificador da conta Microsoft para procurar o utilizador ativo.
        if (!Guid.TryParse(User.GetObjectId(), out var conta)) return Forbid();
        var autor = await db.Utilizadores.Where(u => u.IdContaMicrosoft == conta && u.Ativo)
            .Select(u => new { u.Id, u.Perfil }).SingleOrDefaultAsync(cancellationToken);
        // Só o administrador pode consultar a organização. O responsável também pode consultar a sua equipa.
        if (autor is null ||
            (ambito == "equipa" && autor.Perfil is not (Responsavel or Administrador)) ||
            (ambito == "organizacao" && autor.Perfil != Administrador))
            return Forbid();

        // Começamos pelo primeiro e pelo último dia do ano.
        var inicio = new DateOnly(ano, 1, 1);
        var fim = new DateOnly(ano, 12, 31);
        // Alargamos as datas para incluir as semanas completas, de segunda a domingo.
        inicio = inicio.AddDays(-(((int)inicio.DayOfWeek + 6) % 7));
        fim = fim.AddDays((7 - (int)fim.DayOfWeek) % 7);

        // Uma atribuição sem data de fim indica quem é o responsável atual de cada colaborador.
        var atuais = db.AtribuicoesResponsavel.Where(a => a.DataFim == null);
        // Selecionamos as pessoas que o utilizador tem permissão para consultar.
        var pessoas = db.Utilizadores.Where(u => u.Ativo &&
            (u.Id == autor.Id || ambito == "organizacao" || (ambito == "equipa" &&
                atuais.Any(a => a.ColaboradorId == u.Id && a.ResponsavelId == autor.Id))));
        // No calendário da organização, enviamos o ID do responsável para permitir o filtro por equipa.
        var membros = await pessoas.OrderBy(u => u.Nome).ThenBy(u => u.Id)
            .Select(u => new MembroCalendarioResponse(u.Id, u.Nome, ambito == "organizacao"
                ? atuais.Where(a => a.ColaboradorId == u.Id).Select(a => (int?)a.ResponsavelId).FirstOrDefault()
                : null))
            .ToListAsync(cancellationToken);
        // Usamos a mesma lista de pessoas para procurar as férias aprovadas e os pedidos pendentes.
        var ferias = await (
            from pedido in db.PedidosFerias
            join titular in pessoas on pedido.UtilizadorId equals titular.Id
            // Incluímos também as férias que só têm parte do período dentro destas datas.
            where pedido.DataInicio <= fim && pedido.DataFim >= inicio &&
                (pedido.Estado == Pendente || pedido.Estado == Aprovado)
            orderby pedido.DataInicio, pedido.Id
            select new PedidoCalendarioAnualResponse(pedido.Id, titular.Id, titular.Nome,
                pedido.DataInicio, pedido.DataFim, pedido.Estado, pedido.DiasUteis))
            .ToListAsync(cancellationToken);

        // Pedimos os feriados para identificar os dias úteis do calendário.
        var feriados = await openHolidays.ObterAsync(inicio, fim, cancellationToken);
        var diasUteis = new List<DateOnly>();
        // Se os feriados estiverem indisponíveis, excluímos apenas os fins de semana.
        for (var dia = inicio; dia <= fim; dia = dia.AddDays(1))
            if (CalculoDiasUteisService.EhDiaUtil(dia, feriados ?? [])) diasUteis.Add(dia);

        // Indicamos se conseguimos consultar os feriados para a página poder avisar o utilizador.
        return Ok(new CalendarioAnualResponse(ano, ambito, membros, ferias, diasUteis,
            feriados is not null, feriados ?? []));
    }

    // A página inicial usa a consulta mensal para mostrar as ausências.
    [HttpGet]
    public async Task<ActionResult<CalendarioFeriasResponse>> Consultar(
        [FromQuery] string mes, CancellationToken cancellationToken, [FromQuery] string ambito = "pessoal")
    {
        // Acrescentamos o dia 01 ao ano e ao mês para obter o primeiro dia do mês.
        if (!DateOnly.TryParseExact($"{mes}-01", "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var inicio))
        {
            return BadRequest(new ProblemDetails { Title = "Indica o mês no formato AAAA-MM." });
        }

        if (ambito is not ("pessoal" or "equipa" or "organizacao"))
        {
            return BadRequest(new ProblemDetails { Title = "O âmbito deve ser pessoal, equipa ou organizacao." });
        }

        // Confirmamos a conta Microsoft antes de consultar os dados do utilizador.
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        var autor = await db.Utilizadores.Where(u => u.IdContaMicrosoft == conta && u.Ativo)
            .Select(u => new { u.Id, u.Perfil }).SingleOrDefaultAsync(cancellationToken);
        // Verificamos se o perfil permite consultar o calendário escolhido.
        if (autor is null ||
            (ambito == "equipa" && autor.Perfil is not (Responsavel or Administrador)) ||
            (ambito == "organizacao" && autor.Perfil != Administrador))
        {
            return Forbid();
        }

        // Usamos o número de dias do mês para obter a data final da consulta.
        var fim = new DateOnly(inicio.Year, inicio.Month, DateTime.DaysInMonth(inicio.Year, inicio.Month));
        // Nesta consulta, só mostramos os pedidos pendentes do próprio utilizador.
        var ferias = await (
            from pedido in db.PedidosFerias
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            where pedido.DataInicio <= fim && pedido.DataFim >= inicio &&
                ((titular.Id == autor.Id && (pedido.Estado == Pendente || pedido.Estado == Aprovado)) ||
                 // Para os colegas, só mostramos as férias aprovadas dentro do âmbito escolhido.
                 (pedido.Estado == Aprovado && (ambito == "organizacao" ||
                     (ambito == "equipa" && db.AtribuicoesResponsavel.Any(a =>
                         a.ColaboradorId == titular.Id && a.ResponsavelId == autor.Id && a.DataFim == null)))))
            orderby pedido.DataInicio, pedido.Id
            select new FeriasCalendarioResponse(
                pedido.Id, titular.Id, titular.Nome, pedido.DataInicio, pedido.DataFim, pedido.Estado))
            .ToListAsync(cancellationToken);

        // Juntamos os feriados do mês às férias encontradas.
        var feriados = await openHolidays.ObterAsync(inicio, fim, cancellationToken);
        return Ok(new CalendarioFeriasResponse(mes, ambito, ferias, feriados is not null,
            feriados is null ? "Feriados indisponíveis." : "", feriados ?? []));
    }
}

// Dados que a API envia à página inicial para o mês escolhido.
public sealed record CalendarioFeriasResponse(
    string Mes, string Ambito, IReadOnlyList<FeriasCalendarioResponse> Ferias,
    bool FeriadosDisponiveis, string MensagemFeriados, IReadOnlyList<FeriadoCalendario> Feriados);

// Identifica o colaborador, as datas e o estado de cada pedido.
public sealed record FeriasCalendarioResponse(
    int Id, int ColaboradorId, string Nome, DateOnly DataInicio, DateOnly DataFim, byte Estado);

// O calendário anual também inclui a lista de pessoas e os dias úteis.
public sealed record CalendarioAnualResponse(
    int Ano, string Ambito, IReadOnlyList<MembroCalendarioResponse> Membros,
    IReadOnlyList<PedidoCalendarioAnualResponse> Ferias, IReadOnlyList<DateOnly> DiasUteis,
    bool FeriadosDisponiveis, IReadOnlyList<FeriadoCalendario> Feriados);

// O ID do responsável pode ser nulo quando não há uma equipa associada ou o âmbito é pessoal.
public sealed record MembroCalendarioResponse(int Id, string Nome, int? ResponsavelId);

// Cada pedido do ano inclui o número de dias úteis, se já tiver sido calculado.
public sealed record PedidoCalendarioAnualResponse(
    int Id, int ColaboradorId, string Nome, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis);
