
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class HistoricoPedidoConfiguration
    : IEntityTypeConfiguration<HistoricoPedido>
{
    public void Configure(
        EntityTypeBuilder<HistoricoPedido> entity)
    {
        // Nome da tabela na base de dados
        entity.ToTable("HistoricoPedido", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador automático
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Identificador do pedido de férias
        entity.Property(e => e.PedidoFeriasId)
            .IsRequired();

        // Estado anterior do pedido
        entity.Property(e => e.EstadoAnterior)
            .HasColumnType("tinyint")
            .IsRequired();

        // Novo estado do pedido
        entity.Property(e => e.EstadoNovo)
            .HasColumnType("tinyint")
            .IsRequired();

        // Utilizador que realizou a ação
        entity.Property(e => e.AutorId)
            .IsRequired();

        // Data e hora da alteração
        entity.Property(e => e.OcorridoEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        // Observação ou motivo da decisão
        entity.Property(e => e.Observacao)
            .HasMaxLength(500)
            .IsRequired(false);

        // Relação com o pedido de férias
        entity.HasOne<PedidoFerias>()
            .WithMany()
            .HasForeignKey(e => e.PedidoFeriasId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o autor da alteração
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.AutorId)
            .OnDelete(DeleteBehavior.NoAction);

        // Impede repetir o mesmo estado novo
        entity.HasIndex(e => new
            {
                e.PedidoFeriasId,
                e.EstadoNovo
            })
            .IsUnique()
            .HasDatabaseName(
                "UX_HistoricoPedido_EstadoNovo");

        // Impede abandonar o mesmo estado duas vezes
        entity.HasIndex(e => new
            {
                e.PedidoFeriasId,
                e.EstadoAnterior
            })
            .IsUnique()
            .HasDatabaseName(
                "UX_HistoricoPedido_EstadoAnterior");
    }
}
