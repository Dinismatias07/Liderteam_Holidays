
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class NotificacaoConfiguration
    : IEntityTypeConfiguration<Notificacao>
{
    public void Configure(
        EntityTypeBuilder<Notificacao> entity)
    {
        // Nome da tabela no Azure SQL
        entity.ToTable("Notificacao", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador gerado pelo SQL
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Utilizador que recebe a notificação
        entity.Property(e => e.DestinatarioId)
            .IsRequired();

        // Tipo de notificação
        entity.Property(e => e.Tipo)
            .HasColumnType("tinyint")
            .IsRequired();

        // Pedido de férias associado, opcional
        entity.Property(e => e.PedidoFeriasId)
            .IsRequired(false);

        // Pedido de cancelamento associado, opcional
        entity.Property(e => e.PedidoCancelamentoId)
            .IsRequired(false);

        // Data de criação automática
        entity.Property(e => e.CriadaEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        // Data de leitura, opcional
        entity.Property(e => e.LidaEm)
            .HasColumnType("datetime2(0)")
            .IsRequired(false);

        // Relação com o destinatário
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.DestinatarioId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o pedido de férias
        entity.HasOne<PedidoFerias>()
            .WithMany()
            .HasForeignKey(e => e.PedidoFeriasId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o pedido de cancelamento
        entity.HasOne<PedidoCancelamento>()
            .WithMany()
            .HasForeignKey(e => e.PedidoCancelamentoId)
            .OnDelete(DeleteBehavior.NoAction);
        
        // Índice para consultar notificações por destinatário e leitura
        entity.HasIndex(e => new
        {
            e.DestinatarioId,
            e.LidaEm
        })
        .HasDatabaseName("IX_Notificacao_Destinatario_Lida");

    }
}
