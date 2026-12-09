
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Liderteam.Holidays.Api.Data;

public class HolidaysDbContext : DbContext
{
    public HolidaysDbContext(
        DbContextOptions<HolidaysDbContext> options)
        : base(options)
    {
    }

    public DbSet<Utilizador> Utilizadores
        => Set<Utilizador>();

    public DbSet<Departamento> Departamentos
        => Set<Departamento>();

    public DbSet<AtribuicaoResponsavel> AtribuicoesResponsavel
        => Set<AtribuicaoResponsavel>();

    public DbSet<SaldoFerias> SaldosFerias
        => Set<SaldoFerias>();

    public DbSet<AjusteSaldo> AjustesSaldo
        => Set<AjusteSaldo>();

    public DbSet<PedidoFerias> PedidosFerias
        => Set<PedidoFerias>();

    public DbSet<HistoricoPedido> HistoricosPedido
        => Set<HistoricoPedido>();

    public DbSet<PedidoCancelamento> PedidosCancelamento
        => Set<PedidoCancelamento>();

    public DbSet<Notificacao> Notificacoes
        => Set<Notificacao>();

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(HolidaysDbContext).Assembly);
    }
}
