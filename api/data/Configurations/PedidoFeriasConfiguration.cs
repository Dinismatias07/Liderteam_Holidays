
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class PedidoFeriasConfiguration
    : IEntityTypeConfiguration<PedidoFerias>
{
    public void Configure(
        EntityTypeBuilder<PedidoFerias> entity)
    {
        // Nome da tabela
        entity.ToTable("PedidoFerias", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador automático
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Identificador do colaborador
        entity.Property(e => e.UtilizadorId)
            .IsRequired();

        // Responsável, opcional nos rascunhos
        entity.Property(e => e.ResponsavelId)
            .IsRequired(false);

        // Datas das férias
        entity.Property(e => e.DataInicio)
            .HasColumnType("date")
            .IsRequired();

        entity.Property(e => e.DataFim)
            .HasColumnType("date")
            .IsRequired();

        // Ano das férias
        entity.Property(e => e.Ano)
            .HasColumnType("smallint")
            .IsRequired();

        // Dias úteis, opcionais nos rascunhos
        entity.Property(e => e.DiasUteis)
            .HasColumnType("int")
            .IsRequired(false);

        // Estado inicial: Rascunho
        entity.Property(e => e.Estado)
            .HasColumnType("tinyint")
            .HasDefaultValue((byte)1)
            .IsRequired();

        // Observação opcional
        entity.Property(e => e.Observacao)
            .HasMaxLength(500)
            .IsRequired(false);

        // Data de criação automática
        entity.Property(e => e.CriadoEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        // Relação com o colaborador
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.UtilizadorId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o responsável
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.ResponsavelId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação composta com o saldo do ano
        entity.HasOne<SaldoFerias>()
            .WithMany()
            .HasForeignKey(e => new
            {
                e.UtilizadorId,
                e.Ano
            })
            .HasPrincipalKey(e => new
            {
                e.UtilizadorId,
                e.Ano
            })
            .OnDelete(DeleteBehavior.NoAction);

        // Índice para pedidos por utilizador, ano e estado
        entity.HasIndex(e => new
            {
                e.UtilizadorId,
                e.Ano,
                e.Estado
            })
            .IncludeProperties(e => e.DiasUteis)
            .HasDatabaseName(
                "IX_PedidoFerias_Utilizador_Ano_Estado");

        // Índice para pesquisas por datas
        entity.HasIndex(e => new
            {
                e.UtilizadorId,
                e.DataInicio,
                e.DataFim
            })
            .IncludeProperties(e => e.Estado)
            .HasDatabaseName(
                "IX_PedidoFerias_Utilizador_Datas");

        // Índice para pedidos atribuídos a responsáveis
        entity.HasIndex(e => new
            {
                e.ResponsavelId,
                e.Estado
            })
            .HasDatabaseName(
                "IX_PedidoFerias_Responsavel_Estado");
    }
}
