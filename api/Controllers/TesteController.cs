using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace Liderteam.Holidays.Api.Controllers;

[ApiController]
[Route("api/teste")]
public class TesteController : ControllerBase
{
    [HttpGet]
    public IActionResult Get()
    {
        return Ok(new
        {
            mensagem = "A API Liderteam Holidays está a funcionar."
        });
    }

[HttpGet("base-dados")]
public async Task<IActionResult> TestarBaseDados(
    [FromServices] HolidaysDbContext db,
    [FromServices] IWebHostEnvironment ambiente,
    [FromServices] ILogger<TesteController> logger)
{
    if (!ambiente.IsDevelopment())
    {
        return NotFound();
    }

    try
    {
        // Conta os registos existentes na tabela Utilizador.
        var totalUtilizadores = await db.Utilizadores
            .CountAsync(HttpContext.RequestAborted);

        return Ok(new
        {
            mensagem = "Consulta à tabela Utilizador efetuada com sucesso.",
            servidor = db.Database.GetDbConnection().DataSource,
            baseDados = db.Database.GetDbConnection().Database,
            totalUtilizadores = totalUtilizadores
        });
    }
    catch (SqlException erro)
    {
        logger.LogError(
            erro,
            "Falhou a consulta à tabela Utilizador.");

        return StatusCode(503, new
        {
            mensagem = "Não foi possível consultar a base de dados.",
            codigoSql = erro.Number
        });
    }
}


[HttpGet("modelo")]
public IActionResult TestarModelo(
    [FromServices] HolidaysDbContext db,
    [FromServices] IWebHostEnvironment ambiente,
    [FromServices] ILogger<TesteController> logger)
{
    if (!ambiente.IsDevelopment())
    {
        return NotFound();
    }

    try
    {
        // Obtém o modelo completo do Entity Framework Core
        var modelo = db.Model;

        // Percorre todas as entidades configuradas
        var entidades = modelo.GetEntityTypes()
            .Select(entidade => new
            {
                nome = entidade.ClrType.Name,
                tabela = entidade.GetTableName(),
                esquema = entidade.GetSchema(),

                chavePrimaria = entidade.FindPrimaryKey()?
                    .Properties
                    .Select(p => p.Name)
                    .ToArray(),

                chavesEstrangeiras = entidade.GetForeignKeys()
                    .Select(fk => new
                    {
                        destino = fk.PrincipalEntityType.ClrType.Name,
                        propriedades = fk.Properties
                            .Select(p => p.Name)
                            .ToArray()
                    })
                    .ToArray()
            })
            .OrderBy(e => e.nome)
            .ToList();

        return Ok(new
        {
            mensagem = "Modelo EF Core carregado com sucesso.",
            totalEntidades = entidades.Count,
            entidades
        });
    }
    catch (Exception erro)
    {
        logger.LogError(
            erro,
            "Erro ao validar o modelo EF Core.");

        return StatusCode(500, new
        {
            mensagem = "Erro ao validar o modelo EF Core."
        });
    }
}


[HttpGet("tabelas")]
public async Task<IActionResult> TestarTabelas(
    [FromServices] HolidaysDbContext db,
    [FromServices] IWebHostEnvironment ambiente,
    [FromServices] ILogger<TesteController> logger)
{
    if (!ambiente.IsDevelopment())
    {
        return NotFound();
    }

    try
    {
        var cancelamento = HttpContext.RequestAborted;

        var resultados = new
        {
            Utilizador = await db.Utilizadores
                .CountAsync(cancelamento),

            AtribuicaoResponsavel = await db.AtribuicoesResponsavel
                .CountAsync(cancelamento),

            SaldoFerias = await db.SaldosFerias
                .CountAsync(cancelamento),

            AjusteSaldo = await db.AjustesSaldo
                .CountAsync(cancelamento),

            PedidoFerias = await db.PedidosFerias
                .CountAsync(cancelamento),

            HistoricoPedido = await db.HistoricosPedido
                .CountAsync(cancelamento),

            PedidoCancelamento = await db.PedidosCancelamento
                .CountAsync(cancelamento),

            Notificacao = await db.Notificacoes
                .CountAsync(cancelamento)
        };

        return Ok(new
        {
            mensagem = "Consultas às oito tabelas concluídas.",
            resultados
        });
    }
    catch (Exception erro)
    {
        logger.LogError(
            erro,
            "Erro ao consultar as tabelas.");

        return StatusCode(500, new
        {
            mensagem = "Erro ao consultar uma ou mais tabelas."
        });
    }
}


[HttpGet("estrutura")]
public async Task<IActionResult> TestarEstrutura(
    [FromServices] HolidaysDbContext db,
    [FromServices] IWebHostEnvironment ambiente,
    [FromServices] ILogger<TesteController> logger)
{
    if (!ambiente.IsDevelopment())
    {
        return NotFound();
    }

    try
    {
        var entidades = db.Model.GetEntityTypes()
            .Where(e => e.GetTableName() != null)
            .ToList();

        var resultados = new List<object>();

        foreach (var entidade in entidades)
        {
            var tabela = entidade.GetTableName()!;
            var esquema = entidade.GetSchema() ?? "dbo";

            var identificador = StoreObjectIdentifier.Table(
                tabela, esquema);

            var colunas = entidade.GetProperties()
                .Select(p => new
                {
                    propriedade = p.Name,
                    coluna = p.GetColumnName(identificador),
                    tipo = p.GetColumnType(),
                    obrigatoria = !p.IsNullable
                })
                .ToList();

            resultados.Add(new
            {
                entidade = entidade.ClrType.Name,
                tabela,
                esquema,
                colunas
            });
        }

        return Ok(new
        {
            mensagem = "Estrutura do modelo EF Core obtida.",
            totalEntidades = resultados.Count,
            resultados
        });
    }
    catch (Exception erro)
    {
        logger.LogError(
            erro,
            "Erro ao consultar a estrutura do modelo.");

        return StatusCode(500, new
        {
            mensagem = "Erro ao obter a estrutura do modelo."
        });
    }
}

}