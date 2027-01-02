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

// Este controlador trata dos pedidos de férias de quem iniciou sessão.
[ApiController]
[Authorize]
[Route("api/pedidos")]
public sealed class PedidosFeriasController(
    HolidaysDbContext db, IConfiguration configuracao, OpenHolidaysService openHolidays) : ControllerBase
{
    // Os pedidos começam em rascunho e passam a pendentes quando são submetidos.
    private const byte Rascunho = 1;
    private const byte Pendente = 2;
    private const byte Aprovado = 3;
    private const byte Rejeitado = 4;
    // O tipo de notificação indica se o pedido é novo, foi aprovado ou foi rejeitado.
    private const byte NotificacaoPedidoAprovado = 2;
    private const byte NotificacaoPedidoRejeitado = 3;
    private const byte NotificacaoNovoPedido = 1;
    // Estes perfis podem analisar pedidos de outras pessoas.
    private const byte PerfilResponsavel = 2;
    private const byte PerfilAdministrador = 3;
    // Os cancelamentos têm códigos de estado próprios.
    private const byte CancelamentoPendente = 1;
    // Este limite aplica-se ao total de dias úteis aprovados no mesmo ano.
    private const int LimiteDiasAprovadosAno = 30;
    // Reutilizamos estas mensagens nas operações que verificam as datas e os feriados.
    private const string MensagemDatasInvalidas =
        "Indica datas por ordem, dentro do mesmo ano, no ano atual ou no seguinte.";
    private const string MensagemFeriadosIndisponiveis =
        "Não foi possível confirmar os feriados. Tenta novamente mais tarde.";
    // Usamos a hora de Lisboa para saber qual é o dia e o ano atuais.
    private static readonly TimeZoneInfo FusoLisboa = TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon");

    // Calcula os dias úteis antes de o utilizador enviar o pedido de férias.
    [HttpPost("calculo")]
    [ProducesResponseType<CalculoDiasResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<CalculoDiasResponse>> CalcularDias(
        CalculoDiasRequest pedido, CancellationToken cancellationToken)
    {
        // Confirmamos que a data final é igual ou posterior à inicial.
        if (pedido.DataFim < pedido.DataInicio)
        {
            return BadRequest(new ProblemDetails { Title = "A data final deve ser igual ou posterior à inicial." });
        }

        // Precisamos dos feriados para saber quantos dias descontar do saldo.
        var feriados = await openHolidays.ObterAsync(pedido.DataInicio, pedido.DataFim, cancellationToken);
        if (feriados is null)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
        }

        // Devolvemos a contagem e os feriados para o formulário mostrar o resultado.
        var dias = CalculoDiasUteisService.Calcular(pedido.DataInicio, pedido.DataFim, feriados);
        return Ok(new CalculoDiasResponse(pedido.DataInicio, pedido.DataFim, dias, feriados));
    }

    // Devolve os pedidos da pessoa que iniciou sessão.
    [HttpGet("/api/me/pedidos")]
    public async Task<ActionResult<List<PedidoFeriasListaResponse>>> ListarMeusPedidos(
        [FromQuery, Range(1, 5)] byte? estado,
        [FromQuery, Range(2000, 2100)] short? ano,
        [FromQuery] DateOnly? de,
        [FromQuery] DateOnly? ate,
        CancellationToken cancellationToken)
    {
        // O identificador da conta Microsoft permite saber a quem pertencem os pedidos.
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        // Se o utilizador indicar duas datas para o filtro, verificamos a ordem.
        if (de.HasValue && ate.HasValue && de.Value > ate.Value)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "A data final do filtro deve ser igual ou posterior à data inicial."
            });
        }

        // Aplicamos apenas os filtros que o utilizador preencheu.
        var pedidos = await (
            from pedido in db.PedidosFerias
            join utilizador in db.Utilizadores on pedido.UtilizadorId equals utilizador.Id
            where utilizador.IdContaMicrosoft == idContaMicrosoft && utilizador.Ativo
                && (estado == null || pedido.Estado == estado)
                && (ano == null || pedido.Ano == ano)
                && (de == null || pedido.DataFim >= de)
                && (ate == null || pedido.DataInicio <= ate)
            // Apresentamos primeiro os pedidos criados mais recentemente.
            orderby pedido.CriadoEm descending, pedido.Id descending
            select new PedidoFeriasListaResponse(
                pedido.Id,
                pedido.DataInicio,
                pedido.DataFim,
                pedido.Estado,
                pedido.DiasUteis,
                // Indicamos se já existe um pedido de cancelamento à espera de resposta.
                db.PedidosCancelamento.Any(cancelamento =>
                    cancelamento.PedidoFeriasId == pedido.Id && cancelamento.Estado == CancelamentoPendente)))
            .ToListAsync(cancellationToken);

        return Ok(pedidos);
    }

    // Consulta a data prevista de regresso de um período de férias aprovado.
    [HttpGet("/api/me/pedidos/{id:int}/regresso")]
    public async Task<ActionResult<RegressoFeriasResponse>> ConsultarRegresso(int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        // Usamos a data de Lisboa para excluir as férias que já terminaram.
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        // Procuramos as férias aprovadas desta conta que ainda decorrem ou vão começar.
        var aprovados = await (
            from pedido in db.PedidosFerias
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            where titular.IdContaMicrosoft == conta && titular.Ativo &&
                pedido.Estado == Aprovado && pedido.DataFim >= hoje
            select new { pedido.Id, pedido.DataInicio, pedido.DataFim })
            .ToListAsync(cancellationToken);

        // O ID recebido tem de pertencer a um dos pedidos encontrados.
        var periodo = aprovados.SingleOrDefault(p => p.Id == id);
        if (periodo is null)
        {
            return NotFound(new ProblemDetails { Title = "Período de férias não encontrado." });
        }

        // Consultamos mais sete dias após as últimas férias para procurar o regresso.
        var fimCalendario = aprovados.Max(p => p.DataFim).AddDays(7);
        var feriados = await openHolidays.ObterAsync(periodo.DataFim.AddDays(1), fimCalendario, cancellationToken);
        // Se a consulta dos feriados falhar, avisamos que o serviço está indisponível.
        if (feriados is null)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
        }

        // Enviamos todos os períodos aprovados para ter em conta férias consecutivas.
        var regresso = CalculoDiasUteisService.CalcularRegresso(periodo.DataFim, fimCalendario, feriados,
            aprovados.Select(p => (p.DataInicio, p.DataFim)).ToArray());
        return Ok(new RegressoFeriasResponse(regresso));
    }

    // Lista os pedidos que o responsável ou administrador pode acompanhar.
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

        // Confirmamos que o utilizador está ativo e tem um perfil que permite consultar a equipa.
        var autor = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == idContaMicrosoft && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => new { u.Id, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (autor is null)
        {
            return Forbid();
        }

        // Verificamos as datas do filtro antes de consultar os pedidos.
        if (de.HasValue && ate.HasValue && de.Value > ate.Value)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "A data final do filtro deve ser igual ou posterior à data inicial."
            });
        }

        // Juntamos a cada pedido o saldo do colaborador para o mesmo ano.
        var pedidos = await (
            from pedido in db.PedidosFerias
            join titular in db.Utilizadores on pedido.UtilizadorId equals titular.Id
            join saldo in db.SaldosFerias on new { pedido.UtilizadorId, pedido.Ano }
                equals new { saldo.UtilizadorId, saldo.Ano }
            // Excluímos os rascunhos e os pedidos de quem está a fazer a consulta.
            where pedido.UtilizadorId != autor.Id && pedido.Estado != Rascunho
                // Se o titular for responsável, só um administrador pode decidir o pedido.
                && (titular.Perfil == PerfilResponsavel
                    ? autor.Perfil == PerfilAdministrador
                    : pedido.ResponsavelId == autor.Id)
                && (colaboradorId == null || pedido.UtilizadorId == colaboradorId)
                && (estado == null || pedido.Estado == estado)
                && (de == null || pedido.DataFim >= de)
                && (ate == null || pedido.DataInicio <= ate)
            // Colocamos os pedidos pendentes no início da lista.
            orderby (pedido.Estado == Pendente) descending, pedido.CriadoEm, pedido.Id
            select new PedidoEquipaResponse(
                pedido.Id, titular.Id, titular.Nome, pedido.DataInicio, pedido.DataFim,
                pedido.Estado, pedido.DiasUteis, saldo.DiasDisponiveis,
                // Procuramos colegas da equipa com férias aprovadas nas mesmas datas.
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

    // Consulta os dados de um pedido e o histórico das suas alterações.
    [HttpGet("{id:int}")]
    public async Task<ActionResult<PedidoFeriasDetalheResponse>> ConsultarPedido(
        int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        // Procuramos o pedido pelo ID e confirmamos se o utilizador pode ver os detalhes.
        var detalhe = await (
            from pedido in db.PedidosFerias
            join utilizador in db.Utilizadores on pedido.UtilizadorId equals utilizador.Id
            where pedido.Id == id && db.Utilizadores.Any(autor =>
                autor.IdContaMicrosoft == idContaMicrosoft && autor.Ativo &&
                // Enquanto o pedido for rascunho, só o próprio titular o pode consultar.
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
                // Mostramos as mudanças de estado pela ordem em que aconteceram.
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

        // Se a consulta não devolver dados, respondemos que o pedido não foi encontrado.
        if (detalhe is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        return Ok(detalhe);
    }

    // A aprovação usa a mesma função de decisão que a rejeição.
    [HttpPost("{id:int}/aprovar")]
    public Task<IActionResult> Aprovar(int id, CancellationToken cancellationToken)
        => DecidirAsync(id, Aprovado, null, cancellationToken);

    // Na rejeição, também enviamos o motivo indicado pelo utilizador.
    [HttpPost("{id:int}/rejeitar")]
    public Task<IActionResult> Rejeitar(
        int id, MotivoDecisaoRequest pedido, CancellationToken cancellationToken)
        => DecidirAsync(id, Rejeitado, pedido.Motivo.Trim(), cancellationToken);

    // A função DecidirAsync valida e guarda a decisão sobre um pedido.
    private async Task<IActionResult> DecidirAsync(
        int id, byte decisao, string? motivo, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        // Confirmamos quem vai tomar a decisão e qual é o seu perfil.
        var autor = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => new { u.Id, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (autor is null)
        {
            return Forbid();
        }

        // Só procuramos pedidos que esta pessoa pode decidir. Excluímos sempre os seus próprios pedidos.
        var pedido = from p in db.PedidosFerias
                     join titular in db.Utilizadores on p.UtilizadorId equals titular.Id
                     where p.Id == id && p.Estado != Rascunho && p.UtilizadorId != autor.Id
                         && (titular.Perfil == PerfilResponsavel
                             ? autor.Perfil == PerfilAdministrador
                             : p.ResponsavelId == autor.Id)
                     select p;
        // Guardamos as datas, o estado e os dias úteis que vamos verificar antes de decidir.
        var atual = await pedido
            .Select(p => new { p.UtilizadorId, p.Ano, p.DataInicio, p.DataFim, p.DiasUteis, p.Estado })
            .SingleOrDefaultAsync(cancellationToken);
        if (atual is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        // Só podemos decidir um pedido pendente com os dias úteis já calculados.
        if (atual.Estado != Pendente || atual.DiasUteis is not int dias)
        {
            return Conflict(new ProblemDetails { Title = "O pedido já não está pendente." });
        }

        // Antes de aprovar, voltamos a verificar as datas e o número de dias úteis.
        if (decisao == Aprovado)
        {
            var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
            // A data de início tem de ser posterior a hoje para permitir a aprovação.
            if (atual.DataInicio <= hoje)
            {
                return Conflict(new ProblemDetails
                {
                    Title = "Não podes aprovar um pedido cuja data de início já passou. O pedido pode ser rejeitado."
                });
            }

            // Voltamos a consultar os feriados porque podem ter mudado desde a submissão.
            var feriados = await openHolidays.ObterAsync(atual.DataInicio, atual.DataFim, cancellationToken);
            if (feriados is null)
            {
                return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
            }

            // Comparamos o novo cálculo com os dias que ficaram reservados.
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

        // A transação permite guardar a decisão, o saldo e as notificações em conjunto.
        await using var transacao = await db.Database.BeginTransactionAsync(
            // Na aprovação, evitamos que duas decisões simultâneas ultrapassem o limite anual.
            decisao == Aprovado ? IsolationLevel.Serializable : IsolationLevel.ReadCommitted,
            cancellationToken);

        if (decisao == Aprovado)
        {
            // Somamos os dias já aprovados para este colaborador no mesmo ano.
            var diasJaAprovados = await db.PedidosFerias
                .Where(p => p.UtilizadorId == atual.UtilizadorId && p.Ano == atual.Ano &&
                    p.Estado == Aprovado && p.Id != id)
                .SumAsync(p => p.DiasUteis ?? 0, cancellationToken);
            // Verificamos se ainda há margem para aprovar os dias deste pedido.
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

        // Só atualizamos o pedido se continuar pendente e com os dados que acabámos de verificar.
        var alterados = await pedido.Where(p => p.Estado == Pendente && p.Ano == atual.Ano &&
                p.DataInicio == atual.DataInicio && p.DataFim == atual.DataFim && p.DiasUteis == dias)
            .ExecuteUpdateAsync(setters => setters.SetProperty(p => p.Estado, decisao), cancellationToken);
        if (alterados == 0)
        {
            return Conflict(new ProblemDetails { Title = "O pedido já recebeu uma decisão." });
        }

        // Se o pedido for rejeitado, devolvemos ao saldo os dias reservados na submissão.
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

        // Guardamos no histórico quem decidiu, o novo estado e o motivo da rejeição, se existir.
        db.HistoricosPedido.Add(new HistoricoPedido
        {
            PedidoFeriasId = id, EstadoAnterior = Pendente, EstadoNovo = decisao,
            AutorId = autor.Id, Observacao = motivo
        });
        // Criamos uma notificação para o colaborador saber qual foi a decisão.
        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = atual.UtilizadorId,
            Tipo = decisao == Aprovado ? NotificacaoPedidoAprovado : NotificacaoPedidoRejeitado,
            PedidoFeriasId = id
        });
        await db.SaveChangesAsync(cancellationToken);
        // Confirmamos todas as alterações na base de dados.
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    // Envia um rascunho para aprovação e reserva os dias de férias.
    [HttpPost("{id:int}/submeter")]
    public async Task<IActionResult> Submeter(int id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var conta))
        {
            return Forbid();
        }

        // Procuramos o utilizador ativo e a sua data de admissão.
        var titular = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == conta && u.Ativo)
            .Select(u => new { u.Id, u.DataAdmissao, u.Perfil })
            .SingleOrDefaultAsync(cancellationToken);
        if (titular is null)
        {
            return Forbid();
        }

        // O utilizador só pode submeter um pedido que lhe pertence.
        var pedidos = db.PedidosFerias.Where(p => p.UtilizadorId == titular.Id);
        var pedido = await pedidos.AsNoTracking().SingleOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (pedido is null)
        {
            return NotFound(new ProblemDetails { Title = "Pedido de férias não encontrado." });
        }

        // Verificamos se o pedido ainda está em rascunho para evitar uma segunda submissão.
        if (pedido.Estado != Rascunho)
        {
            return Conflict(new ProblemDetails { Title = "Só podes submeter um rascunho." });
        }

        // O pedido não pode começar antes de hoje nem antes da admissão do colaborador.
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa));
        if (!DatasValidasParaRascunho(pedido.DataInicio, pedido.DataFim) ||
            pedido.DataInicio < hoje || pedido.DataInicio < titular.DataAdmissao)
        {
            return BadRequest(new ProblemDetails { Title = "O pedido deve começar hoje ou depois, após a admissão." });
        }

        // No ano de admissão, verificamos a partir de que data o colaborador pode marcar férias.
        if (pedido.Ano == titular.DataAdmissao.Year &&
            pedido.DataInicio < SaldosService.CalcularDataDisponibilidadeAnoAdmissao(titular.DataAdmissao))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "As férias do ano de admissão só podem começar após seis meses de contrato."
            });
        }

        // Consultamos os feriados antes de calcular os dias que vão ficar reservados.
        var feriados = await openHolidays.ObterAsync(pedido.DataInicio, pedido.DataFim, cancellationToken);
        if (feriados is null)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: MensagemFeriadosIndisponiveis);
        }

        var dias = CalculoDiasUteisService.Calcular(pedido.DataInicio, pedido.DataFim, feriados);
        // Um pedido tem de incluir pelo menos um dia útil.
        if (dias == 0)
        {
            return BadRequest(new ProblemDetails { Title = "O pedido deve incluir pelo menos um dia útil." });
        }

        // Se algum dos passos seguintes falhar, a reserva e a submissão ficam sem efeito.
        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        // A base de dados exige que cada pedido submetido tenha um responsável.
        // Quando o titular é responsável, indicamos um administrador para receber o pedido.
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

        // Retiramos os dias do saldo disponível apenas se houver dias suficientes.
        var reservas = await db.SaldosFerias
            .Where(s => s.UtilizadorId == titular.Id && s.Ano == pedido.Ano && s.DiasDisponiveis >= dias)
            .ExecuteUpdateAsync(setters => setters.SetProperty(s => s.DiasDisponiveis, s => s.DiasDisponiveis - dias),
                cancellationToken);
        if (reservas == 0)
        {
            return Conflict(new ProblemDetails { Title = "Saldo de férias insuficiente ou indisponível." });
        }

        // Verificamos se já existem férias pendentes ou aprovadas que coincidam com estas datas.
        var sobreposto = await pedidos.AnyAsync(p => p.Id != id &&
            (p.Estado == Pendente || p.Estado == Aprovado) &&
            p.DataInicio <= pedido.DataFim && p.DataFim >= pedido.DataInicio, cancellationToken);
        if (sobreposto)
        {
            return Conflict(new ProblemDetails { Title = "Já existe um pedido pendente ou aprovado para estas datas." });
        }

        // Passamos o pedido a pendente se ninguém tiver alterado as datas ou o estado do rascunho.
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

        // Registamos a passagem de rascunho para pendente no histórico.
        db.HistoricosPedido.Add(new HistoricoPedido
        {
            PedidoFeriasId = id, EstadoAnterior = Rascunho, EstadoNovo = Pendente, AutorId = titular.Id
        });
        // Avisamos o responsável de que há um novo pedido para analisar.
        db.Notificacoes.Add(new Notificacao
        {
            DestinatarioId = responsavelId.Value,
            Tipo = NotificacaoNovoPedido,
            PedidoFeriasId = id
        });
        await db.SaveChangesAsync(cancellationToken);
        // Confirmamos a reserva dos dias e a submissão na mesma transação.
        await transacao.CommitAsync(cancellationToken);
        return NoContent();
    }

    // Permite ao titular alterar as datas e a observação de um rascunho.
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

        // Usamos o ID do pedido e a conta Microsoft para confirmar quem pode editar o rascunho.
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

        // Se o rascunho já foi submetido, devolvemos o estado em que se encontra.
        if (atual.Estado != Rascunho)
        {
            return RascunhoJaAlterado(atual.Estado);
        }

        var ano = (short)inicio.Year;
        // Se o utilizador mudar o ano das férias, verificamos se existe saldo para o novo ano.
        if (ano != atual.Ano)
        {
            await SaldosService.ObterOuCriarSaldoAnualAsync(db, atual.UtilizadorId, ano, cancellationToken);
        }

        // Só guardamos os novos dados se o pedido ainda estiver em rascunho.
        var alterados = await pedidosDoTitular.Where(p => p.Estado == Rascunho)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(p => p.Ano, ano)
                .SetProperty(p => p.DataInicio, inicio)
                .SetProperty(p => p.DataFim, fim)
                .SetProperty(p => p.Observacao, pedido.Observacao), cancellationToken);
        // Se nada mudou, verificamos se o rascunho foi eliminado ou se já mudou de estado.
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

    // Permite ao titular eliminar um pedido que ainda esteja em rascunho.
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

        // Limitamos a pesquisa aos pedidos da conta que iniciou sessão.
        var pedidosDoTitular = db.PedidosFerias.Where(p => p.Id == id &&
            db.Utilizadores.Any(u => u.Id == p.UtilizadorId && u.IdContaMicrosoft == idContaMicrosoft && u.Ativo));

        // Verificamos o estado no momento de eliminar o pedido.
        var eliminados = await pedidosDoTitular.Where(p => p.Estado == Rascunho)
            .ExecuteDeleteAsync(cancellationToken);
        if (eliminados > 0)
        {
            return NoContent();
        }

        // Se o pedido não foi eliminado, consultamos o estado para explicar o motivo.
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

    // Cria um rascunho com as datas e a observação do utilizador.
    [HttpPost]
    [ProducesResponseType<RascunhoFeriasResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<RascunhoFeriasResponse>> CriarRascunho(
        CriarRascunhoRequest pedido, CancellationToken cancellationToken)
    {
        var inicio = pedido.DataInicio!.Value;
        var fim = pedido.DataFim!.Value;
        // Verificamos as datas antes de guardar o rascunho.
        if (!DatasValidasParaRascunho(inicio, fim))
        {
            return BadRequest(new ProblemDetails { Title = MensagemDatasInvalidas });
        }

        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        await using var transacao = await db.Database.BeginTransactionAsync(cancellationToken);
        // Usamos a conta Microsoft para obter o ID do utilizador na base de dados.
        var utilizadorId = await db.Utilizadores
            .Where(u => u.IdContaMicrosoft == idContaMicrosoft && u.Ativo)
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
        if (utilizadorId is null)
        {
            return Forbid();
        }

        // Procuramos o saldo do ano escolhido e criamos esse saldo se ainda não existir.
        var ano = (short)inicio.Year;
        await SaldosService.ObterOuCriarSaldoAnualAsync(db, utilizadorId.Value, ano, cancellationToken);

        // Guardamos os dados do pedido. Os dias só são reservados quando o utilizador o submete.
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

        // O código 201 confirma a criação e a resposta inclui o ID do novo rascunho.
        return StatusCode(StatusCodes.Status201Created, new RascunhoFeriasResponse(
            rascunho.Id, inicio, fim, rascunho.Estado, rascunho.Observacao));
    }

    // As duas datas têm de pertencer ao mesmo ano, que pode ser o atual ou o seguinte.
    private static bool DatasValidasParaRascunho(DateOnly inicio, DateOnly fim)
    {
        var anoAtual = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, FusoLisboa).Year;
        return fim >= inicio && inicio.Year == fim.Year && (inicio.Year == anoAtual || inicio.Year == anoAtual + 1);
    }

    // Devolvemos o estado atual do pedido para explicar por que já não pode ser editado.
    private ConflictObjectResult RascunhoJaAlterado(byte estado)
    {
        return Conflict(new ProblemDetails
        {
            Title = "Só podes editar pedidos em rascunho.",
            Extensions = { ["estado"] = estado }
        });
    }
}

// O formulário envia as datas obrigatórias e uma observação opcional.
public sealed record CriarRascunhoRequest(
    [Required] DateOnly? DataInicio,
    [Required] DateOnly? DataFim,
    [StringLength(500)] string? Observacao);

// Para calcular os dias úteis só precisamos das duas datas.
public sealed record CalculoDiasRequest([Required] DateOnly DataInicio, [Required] DateOnly DataFim);

// A resposta inclui o período, o total de dias úteis e os feriados encontrados.
public sealed record CalculoDiasResponse(
    DateOnly DataInicio, DateOnly DataFim, int DiasUteis, IReadOnlyList<FeriadoCalendario> Feriados);

// Depois de guardar, devolvemos o ID e os dados do rascunho.
public sealed record RascunhoFeriasResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, string? Observacao);

// A data de regresso pode ser nula se não encontrarmos um dia útil no intervalo consultado.
public sealed record RegressoFeriasResponse(DateOnly? DataRegresso);

// Cada pedido da lista pessoal indica se há um cancelamento pendente.
public sealed record PedidoFeriasListaResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis, bool TemCancelamentoPendente);

// Na lista da equipa também mostramos o saldo e as ausências que coincidem com o pedido.
public sealed record PedidoEquipaResponse(
    int Id, int ColaboradorId, string NomeColaborador, DateOnly DataInicio, DateOnly DataFim,
    byte Estado, int? DiasUteis, int DiasDisponiveis, IReadOnlyList<AusenciaEquipaResponse> AusenciasDaEquipa);

// Identifica o colega ausente e o período em que está de férias.
public sealed record AusenciaEquipaResponse(
    int ColaboradorId, string NomeColaborador, DateOnly DataInicio, DateOnly DataFim);

// Os detalhes incluem a observação do colaborador e o histórico do pedido.
public sealed record PedidoFeriasDetalheResponse(
    int Id, DateOnly DataInicio, DateOnly DataFim, byte Estado, int? DiasUteis, string? Observacao,
    IReadOnlyList<HistoricoPedidoResponse> Historico);

// Cada registo indica quem mudou o estado do pedido e quando o fez.
public sealed record HistoricoPedidoResponse(
    byte EstadoAnterior, byte EstadoNovo, int AutorId, DateTime OcorridoEm, string? Observacao);

// Para rejeitar um pedido é obrigatório indicar um motivo com até 500 caracteres.
public sealed record MotivoDecisaoRequest([Required, StringLength(500)] string Motivo);
