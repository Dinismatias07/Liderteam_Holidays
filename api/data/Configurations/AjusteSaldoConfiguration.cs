
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class AjusteSaldoConfiguration
    : IEntityTypeConfiguration<AjusteSaldo>
{
    public void Configure(
        EntityTypeBuilder<AjusteSaldo> entity)
    {
        // Nome da tabela no Azure SQL
        entity.ToTable("AjusteSaldo", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador gerado automaticamente pelo SQL
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Identificador do saldo que será ajustado
        entity.Property(e => e.SaldoFeriasId)
            .IsRequired();

        // Quantidade de dias adicionados ou retirados
        entity.Property(e => e.Dias)
            .HasColumnType("int")
            .IsRequired();

        // Motivo obrigatório do ajuste
        entity.Property(e => e.Motivo)
            .HasMaxLength(500)
            .IsRequired();

        // Identificador do administrador
        entity.Property(e => e.AutorId)
            .IsRequired();

        // Data e hora da criação do ajuste
        entity.Property(e => e.CriadoEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        // Relação com o saldo de férias
        entity.HasOne<SaldoFerias>()
            .WithMany()
            .HasForeignKey(e => e.SaldoFeriasId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o administrador que realizou o ajuste
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.AutorId)
            .OnDelete(DeleteBehavior.NoAction);
    }
}
