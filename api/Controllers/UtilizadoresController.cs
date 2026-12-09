using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;
using Liderteam.Holidays.Api.Models;
using Liderteam.Holidays.Api.Services;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/utilizadores")]
public sealed class UtilizadoresController(HolidaysDbContext db, EntraDirectoryService entra) : ControllerBase
{
    private const byte Administrador = 3;
    private const int TamanhoPagina = 50;

    [HttpGet("contas-entra")]
    public async Task<ActionResult<IReadOnlyList<ContaEntraResponse>>> PesquisarContasEntra(
        [FromQuery, System.ComponentModel.DataAnnotations.MinLength(2)] string pesquisa,
        CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        try
        {
            var contas = await entra.PesquisarAsync(pesquisa.Trim(), cancellationToken);
            if (contas is null) return Problem(statusCode: 503, title: "Microsoft Graph indisponível.");
            var idsLigados = await db.Utilizadores.Select(u => u.IdContaMicrosoft).ToListAsync(cancellationToken);
            return Ok(contas.Where(c => !idsLigados.Contains(c.Id))
                .Select(c => new ContaEntraResponse(c.Id, c.Nome, c.Email)).ToArray());
        }
        catch (EntraIndisponivelException erro)
        {
            return Problem(statusCode: 503, title: erro.Message);
        }
        catch (HttpRequestException)
        {
            return Problem(statusCode: 503, title: "Não foi possível contactar o Microsoft Graph.");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return Problem(statusCode: 503, title: "O Microsoft Graph demorou demasiado tempo a responder.");
        }
    }

    [HttpPost]
    public async Task<ActionResult<UtilizadorCriadoResponse>> Criar(
        CriarUtilizadorRequest pedido, CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        var conta = await entra.ObterAsync(pedido.IdContaMicrosoft, cancellationToken);
        if (conta is null) return BadRequest(new ProblemDetails { Title = "A conta não existe, está desativada ou não pode ser usada." });
        if (await db.Utilizadores.AnyAsync(u => u.IdContaMicrosoft == conta.Id || u.Email == conta.Email, cancellationToken))
            return Conflict(new ProblemDetails { Title = "Esta conta já está ligada ao projeto. Se estiver desativada, reative o registo existente." });
        if (pedido.Perfil is < 1 or > 3) return BadRequest(new ProblemDetails { Title = "Perfil inválido." });
        if (pedido.DepartamentoId is int dep && !await db.Departamentos.AnyAsync(d => d.Id == dep, cancellationToken))
            return BadRequest(new ProblemDetails { Title = "Departamento não encontrado." });
        var responsavel = pedido.ResponsavelId is int rid
            ? await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == rid && u.Ativo && u.IdContaMicrosoft != conta.Id, cancellationToken)
            : null;
        if (pedido.ResponsavelId is not null && responsavel is null)
            return BadRequest(new ProblemDetails { Title = "O responsável tem de estar ativo e ser diferente do novo utilizador." });

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon")));
        var utilizador = new Utilizador
        {
            IdContaMicrosoft = conta.Id, Nome = conta.Nome, Email = conta.Email,
            Perfil = pedido.Perfil, DepartamentoId = pedido.DepartamentoId,
            DataAdmissao = pedido.DataAdmissao, Ativo = true
        };
        db.Utilizadores.Add(utilizador);
        await db.SaveChangesAsync(cancellationToken);
        await SaldosService.ObterOuCriarSaldoAnualAsync(db, utilizador.Id, (short)hoje.Year, cancellationToken);
        if (responsavel is not null)
        {
            db.AtribuicoesResponsavel.Add(new AtribuicaoResponsavel
            { ColaboradorId = utilizador.Id, ResponsavelId = responsavel.Id, DataInicio = hoje });
            if (responsavel.Perfil == 1) responsavel.Perfil = 2;
            await db.SaveChangesAsync(cancellationToken);
        }
        await tx.CommitAsync(cancellationToken);
        return CreatedAtAction(nameof(Listar), new { pagina = 1 },
            new UtilizadorCriadoResponse(utilizador.Id, utilizador.Nome, utilizador.Email, utilizador.Perfil, utilizador.DepartamentoId, utilizador.DataAdmissao));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<UtilizadorDetalheResponse>> Consultar(int id, CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        var item = await db.Utilizadores.Where(u => u.Id == id).Select(u => new UtilizadorDetalheResponse(
            u.Id, u.Nome, u.Email, u.Perfil, u.DepartamentoId, u.DataAdmissao, u.Ativo,
            db.AtribuicoesResponsavel.Where(a => a.ColaboradorId == u.Id && a.DataFim == null)
                .Select(a => (int?)a.ResponsavelId).FirstOrDefault())).SingleOrDefaultAsync(cancellationToken);
        return item is null ? NotFound() : Ok(item);
    }

    [HttpPatch("{id:int}")]
    public async Task<IActionResult> Editar(int id, EditarUtilizadorRequest pedido, CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        var user = await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return NotFound();
        if (pedido.Perfil is < 1 or > 3) return BadRequest(new ProblemDetails { Title = "Perfil inválido." });
        if (pedido.DepartamentoId is int dep && !await db.Departamentos.AnyAsync(d => d.Id == dep, cancellationToken))
            return BadRequest(new ProblemDetails { Title = "Departamento não encontrado." });
        if (user.Perfil == Administrador && pedido.Perfil != Administrador && user.Ativo &&
            await db.Utilizadores.CountAsync(u => u.Ativo && u.Perfil == Administrador, cancellationToken) <= 1)
            return Conflict(new ProblemDetails { Title = "Tem de existir pelo menos um administrador ativo." });
        if (pedido.Perfil == 1 && (await db.AtribuicoesResponsavel.AnyAsync(a => a.ResponsavelId == id && a.DataFim == null, cancellationToken) ||
            await db.PedidosFerias.AnyAsync(p => p.ResponsavelId == id && p.Estado == 2, cancellationToken) ||
            await db.PedidosCancelamento.AnyAsync(c => c.ResponsavelId == id && c.Estado == 1, cancellationToken)))
            return Conflict(new ProblemDetails { Title = "Não podes remover o perfil de responsável enquanto tiver equipa ou decisões pendentes." });

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        if (user.DataAdmissao != pedido.DataAdmissao)
        {
            var saldo = await db.SaldosFerias.SingleOrDefaultAsync(s => s.UtilizadorId == id && s.Ano == user.DataAdmissao.Year, cancellationToken);
            if (saldo is not null)
            {
                var diferenca = SaldosService.CalcularDiasAtribuidos(pedido.DataAdmissao, saldo.Ano) - saldo.DiasAtribuidos;
                if (saldo.DiasDisponiveis + diferenca < 0)
                    return Conflict(new ProblemDetails { Title = "A alteração deixaria o saldo negativo. Corrige os pedidos ou o saldo antes." });
                saldo.DiasAtribuidos += diferenca;
                saldo.DiasDisponiveis += diferenca;
            }
        }
        user.Perfil = pedido.Perfil;
        user.DepartamentoId = pedido.DepartamentoId;
        user.DataAdmissao = pedido.DataAdmissao;
        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPut("{id:int}/responsavel")]
    public async Task<IActionResult> MudarResponsavel(int id, AlterarResponsavelRequest pedido, CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        var colaborador = await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == id && u.Ativo, cancellationToken);
        var responsavel = await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == pedido.ResponsavelId && u.Ativo, cancellationToken);
        if (colaborador is null) return NotFound();
        if (responsavel is null || responsavel.Id == id) return BadRequest(new ProblemDetails { Title = "Escolhe um responsável ativo diferente do colaborador." });
        if (await CriaCicloAsync(id, responsavel.Id, cancellationToken)) return Conflict(new ProblemDetails { Title = "Esta atribuição criaria um ciclo na hierarquia." });
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon")));
        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        var atual = await db.AtribuicoesResponsavel.SingleOrDefaultAsync(a => a.ColaboradorId == id && a.DataFim == null, cancellationToken);
        if (atual?.ResponsavelId == responsavel.Id) return NoContent();
        if (atual is not null) atual.DataFim = hoje;
        db.AtribuicoesResponsavel.Add(new AtribuicaoResponsavel { ColaboradorId = id, ResponsavelId = responsavel.Id, DataInicio = hoje });
        if (responsavel.Perfil == 1) responsavel.Perfil = 2;
        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:int}/reativar")]
    public async Task<IActionResult> Reativar(int id, CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        var user = await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return NotFound();
        if (user.Ativo) return NoContent();
        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        user.Ativo = true;
        await db.SaveChangesAsync(cancellationToken);
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon")));
        var ano = (short)hoje.Year;
        var jaExistia = await db.SaldosFerias.AnyAsync(s => s.UtilizadorId == id && s.Ano == ano, cancellationToken);
        var diasTransitados = !jaExistia
            ? await db.SaldosFerias.Where(s => s.UtilizadorId == id && s.Ano == ano - 1)
                .Select(s => (int?)s.DiasDisponiveis).SingleOrDefaultAsync(cancellationToken) ?? 0
            : 0;
        await SaldosService.ObterOuCriarSaldoAnualAsync(db, id, ano, cancellationToken);
        if (!jaExistia && diasTransitados > 0)
            await db.SaldosFerias.Where(s => s.UtilizadorId == id && s.Ano == ano)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.DiasTransitados, diasTransitados)
                    .SetProperty(x => x.DiasDisponiveis, x => x.DiasDisponiveis + diasTransitados), cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:int}/desativar")]
    public async Task<IActionResult> Desativar(int id, [FromBody] DesativarUtilizadorRequest? pedido, CancellationToken cancellationToken)
    {
        var adminId = await ObterAdministradorIdAsync(cancellationToken);
        if (adminId is null) return Forbid();
        if (id == adminId) return Conflict(new ProblemDetails { Title = "Não podes desativar a tua própria conta." });
        var user = await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == id && u.Ativo, cancellationToken);
        if (user is null) return NotFound();
        if (user.Perfil == Administrador && await db.Utilizadores.CountAsync(u => u.Ativo && u.Perfil == Administrador, cancellationToken) <= 1)
            return Conflict(new ProblemDetails { Title = "Tem de existir pelo menos um administrador ativo." });
        var precisaSubstituto = await db.AtribuicoesResponsavel.AnyAsync(a => a.ResponsavelId == id && a.DataFim == null, cancellationToken) ||
            await db.PedidosFerias.AnyAsync(p => p.ResponsavelId == id && p.Estado == 2, cancellationToken) ||
            await db.PedidosCancelamento.AnyAsync(c => c.ResponsavelId == id && c.Estado == 1, cancellationToken);
        var substituto = pedido?.SubstitutoId is int sid
            ? await db.Utilizadores.SingleOrDefaultAsync(u => u.Id == sid && u.Ativo && u.Id != id && (u.Perfil == 2 || u.Perfil == 3), cancellationToken)
            : null;
        if (precisaSubstituto && substituto is null) return Conflict(new ProblemDetails { Title = "Indica um substituto ativo com perfil de responsável ou administrador." });
        if (substituto is not null && await CriaCicloAsync(id, substituto.Id, cancellationToken))
            return Conflict(new ProblemDetails { Title = "O substituto criaria um ciclo na hierarquia." });

        await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
        var hoje = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, TimeZoneInfo.FindSystemTimeZoneById("Europe/Lisbon")));
        if (substituto is not null)
        {
            var atribuicoes = await db.AtribuicoesResponsavel.Where(a => a.ResponsavelId == id && a.DataFim == null).ToListAsync(cancellationToken);
            foreach (var a in atribuicoes) { a.DataFim = hoje; db.AtribuicoesResponsavel.Add(new AtribuicaoResponsavel { ColaboradorId = a.ColaboradorId, ResponsavelId = substituto.Id, DataInicio = hoje }); }
            var pedidosReatribuidos = await db.PedidosFerias.Where(p => p.ResponsavelId == id && p.Estado == 2)
                .Select(p => p.Id).ToListAsync(cancellationToken);
            var cancelamentosReatribuidos = await db.PedidosCancelamento.Where(c => c.ResponsavelId == id && c.Estado == 1)
                .Select(c => c.Id).ToListAsync(cancellationToken);
            await db.PedidosFerias.Where(p => p.ResponsavelId == id && p.Estado == 2).ExecuteUpdateAsync(s => s.SetProperty(p => p.ResponsavelId, substituto.Id), cancellationToken);
            await db.PedidosCancelamento.Where(c => c.ResponsavelId == id && c.Estado == 1).ExecuteUpdateAsync(s => s.SetProperty(c => c.ResponsavelId, substituto.Id), cancellationToken);
            foreach (var pedidoId in pedidosReatribuidos)
                db.Notificacoes.Add(new Notificacao { DestinatarioId = substituto.Id, Tipo = 5, PedidoFeriasId = pedidoId });
            foreach (var cancelamentoId in cancelamentosReatribuidos)
                db.Notificacoes.Add(new Notificacao { DestinatarioId = substituto.Id, Tipo = 5, PedidoCancelamentoId = cancelamentoId });
        }

        var pendentes = await db.PedidosFerias.Where(p => p.UtilizadorId == id && p.Estado == 2 && p.DiasUteis != null)
            .Select(p => new { p.Id, p.Ano, Dias = p.DiasUteis!.Value, p.ResponsavelId }).ToListAsync(cancellationToken);
        foreach (var p in pendentes)
        {
            await db.PedidosFerias.Where(x => x.Id == p.Id && x.Estado == 2)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Estado, (byte)5), cancellationToken);
            await db.SaldosFerias.Where(s => s.UtilizadorId == id && s.Ano == p.Ano)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.DiasDisponiveis, x => x.DiasDisponiveis + p.Dias), cancellationToken);
            db.HistoricosPedido.Add(new HistoricoPedido { PedidoFeriasId = p.Id, EstadoAnterior = 2, EstadoNovo = 5, AutorId = adminId.Value, Observacao = "Cancelado por desativação da conta" });
            if (p.ResponsavelId is int rid && rid != adminId)
                db.Notificacoes.Add(new Notificacao { DestinatarioId = rid, Tipo = 4, PedidoFeriasId = p.Id });
        }
        user.Ativo = false;
        await db.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet]
    public async Task<ActionResult<ListaUtilizadoresResponse>> Listar(
        CancellationToken cancellationToken, [FromQuery] int pagina = 1)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft) ||
            !await db.Utilizadores.AnyAsync(u => u.IdContaMicrosoft == idContaMicrosoft &&
                u.Ativo && u.Perfil == Administrador, cancellationToken))
        {
            return Forbid();
        }

        var registosAIgnorar = ((long)pagina - 1) * TamanhoPagina;
        if (pagina < 1 || registosAIgnorar > int.MaxValue)
        {
            return BadRequest(new ProblemDetails { Title = "Indica um número de página válido, a partir de 1." });
        }

        var utilizadores = await db.Utilizadores
            .AsNoTracking()
            .OrderBy(u => u.Nome)
            .ThenBy(u => u.Id)
            .Skip((int)registosAIgnorar)
            .Take(TamanhoPagina + 1)
            .Select(u => new UtilizadorListaResponse(
                u.Id,
                u.Nome,
                u.Email,
                u.Perfil,
                u.Ativo,
                (from atribuicao in db.AtribuicoesResponsavel
                 join responsavel in db.Utilizadores on atribuicao.ResponsavelId equals responsavel.Id
                 where atribuicao.ColaboradorId == u.Id && atribuicao.DataFim == null
                 select new ResponsavelListaResponse(responsavel.Id, responsavel.Nome))
                .FirstOrDefault()))
            .ToListAsync(cancellationToken);

        return Ok(new ListaUtilizadoresResponse(
            pagina, utilizadores.Take(TamanhoPagina).ToArray(), utilizadores.Count > TamanhoPagina));
    }

    [HttpGet("/api/departamentos")]
    public async Task<IActionResult> ListarDepartamentos(CancellationToken cancellationToken)
    {
        if (!await EhAdministradorAsync(cancellationToken)) return Forbid();
        return Ok(await db.Departamentos.AsNoTracking().OrderBy(d => d.Nome)
            .Select(d => new DepartamentoUtilizadorResponse(d.Id, d.Nome)).ToListAsync(cancellationToken));
    }

    private async Task<bool> EhAdministradorAsync(CancellationToken ct) => await ObterAdministradorIdAsync(ct) is not null;

    private Task<int?> ObterAdministradorIdAsync(CancellationToken ct) =>
        Guid.TryParse(User.GetObjectId(), out var oid)
            ? db.Utilizadores.Where(u => u.IdContaMicrosoft == oid && u.Ativo && u.Perfil == Administrador)
                .Select(u => (int?)u.Id).SingleOrDefaultAsync(ct)
            : Task.FromResult<int?>(null);

    private async Task<bool> CriaCicloAsync(int colaboradorId, int responsavelId, CancellationToken ct)
    {
        var atual = responsavelId;
        var visitados = new HashSet<int>();
        while (visitados.Add(atual))
        {
            if (atual == colaboradorId) return true;
            var superior = await db.AtribuicoesResponsavel
                .Where(a => a.ColaboradorId == atual && a.DataFim == null)
                .Select(a => (int?)a.ResponsavelId).SingleOrDefaultAsync(ct);
            if (superior is null) return false;
            atual = superior.Value;
        }
        return true;
    }
}

public sealed record ListaUtilizadoresResponse(
    int Pagina, IReadOnlyList<UtilizadorListaResponse> Utilizadores, bool TemMaisPaginas);

public sealed record UtilizadorListaResponse(
    int Id, string Nome, string Email, byte Perfil, bool Ativo, ResponsavelListaResponse? ResponsavelAtual);

public sealed record ResponsavelListaResponse(int Id, string Nome);
public sealed record ContaEntraResponse(Guid IdContaMicrosoft, string Nome, string Email);
public sealed record CriarUtilizadorRequest(Guid IdContaMicrosoft, byte Perfil, int? DepartamentoId, DateOnly DataAdmissao, int? ResponsavelId);
public sealed record UtilizadorCriadoResponse(int Id, string Nome, string Email, byte Perfil, int? DepartamentoId, DateOnly DataAdmissao);
public sealed record UtilizadorDetalheResponse(int Id, string Nome, string Email, byte Perfil, int? DepartamentoId, DateOnly DataAdmissao, bool Ativo, int? ResponsavelId);
public sealed record EditarUtilizadorRequest(byte Perfil, int? DepartamentoId, DateOnly DataAdmissao);
public sealed record AlterarResponsavelRequest(int ResponsavelId);
public sealed record DesativarUtilizadorRequest(int? SubstitutoId);
public sealed record DepartamentoUtilizadorResponse(int Id, string Nome);
