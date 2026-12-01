
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class PedidoCancelamentoConfiguration
    : IEntityTypeConfiguration<PedidoCancelamento>
{
    public void Configure(
        EntityTypeBuilder<PedidoCancelamento> entity)
    {
        // Nome da tabela no Azure SQL
        entity.ToTable("PedidoCancelamento", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador automático
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Pedido de férias associado
        entity.Property(e => e.PedidoFeriasId)
            .IsRequired();

        // Motivo apresentado pelo colaborador
        entity.Property(e => e.Motivo)
            .HasMaxLength(500)
            .IsRequired();

        // Data de criação automática
        entity.Property(e => e.SolicitadoEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        // Responsável pela decisão
        entity.Property(e => e.ResponsavelId)
            .IsRequired();

        // Estado inicial: Pendente
        entity.Property(e => e.Estado)
            .HasColumnType("tinyint")
            .HasDefaultValue((byte)1)
            .IsRequired();

        // Data da decisão ou desistência
        entity.Property(e => e.DecididoEm)
            .HasColumnType("datetime2(0)")
            .IsRequired(false);

        // Motivo da rejeição
        entity.Property(e => e.MotivoDecisao)
            .HasMaxLength(500)
            .IsRequired(false);

        // Relação com o pedido de férias
        entity.HasOne<PedidoFerias>()
            .WithMany()
            .HasForeignKey(e => e.PedidoFeriasId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o responsável
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.ResponsavelId)
            .OnDelete(DeleteBehavior.NoAction);

        // Apenas um cancelamento pendente por pedido
        entity.HasIndex(e => e.PedidoFeriasId)
            .IsUnique()
            .HasFilter("([Estado]=(1))")
            .HasDatabaseName(
                "UX_PedidoCancelamento_PendentePorPedido");

        // Índice para consultar o histórico
        entity.HasIndex(e => new
            {
                e.PedidoFeriasId,
                e.SolicitadoEm
            })
            .HasDatabaseName(
                "IX_PedidoCancelamento_Pedido");

        // Índice para os cancelamentos de um responsável
        entity.HasIndex(e => new
            {
                e.ResponsavelId,
                e.Estado
            })
            .HasDatabaseName(
                "IX_PedidoCancelamento_Responsavel_Estado");
    }
}
