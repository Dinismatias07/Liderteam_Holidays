
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class SaldoFeriasConfiguration
    : IEntityTypeConfiguration<SaldoFerias>
{
    public void Configure(
        EntityTypeBuilder<SaldoFerias> entity)
    {
        // Nome da tabela na base de dados
        entity.ToTable("SaldoFerias", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador gerado automaticamente pelo SQL
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Identificador do colaborador
        entity.Property(e => e.UtilizadorId)
            .IsRequired();

        // Ano do saldo
        entity.Property(e => e.Ano)
            .HasColumnType("smallint")
            .IsRequired();

        // Dias atribuídos no ano
        entity.Property(e => e.DiasAtribuidos)
            .HasColumnType("int")
            .IsRequired();

        // Dias transitados do ano anterior
        entity.Property(e => e.DiasTransitados)
            .HasColumnType("int")
            .IsRequired();

        // Dias disponíveis para novos pedidos
        entity.Property(e => e.DiasDisponiveis)
            .HasColumnType("int")
            .IsRequired();

        // Relação com a tabela Utilizador
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.UtilizadorId)
            .OnDelete(DeleteBehavior.NoAction);

        // Um único saldo por colaborador e por ano
        entity.HasAlternateKey(e => new
        {
            e.UtilizadorId,
            e.Ano
        })
        .HasName("UQ_SaldoFerias_UtilizadorAno");
    }
}
