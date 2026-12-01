
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class AtribuicaoResponsavelConfiguration
    : IEntityTypeConfiguration<AtribuicaoResponsavel>
{
    public void Configure(
        EntityTypeBuilder<AtribuicaoResponsavel> entity)
    {
        // Nome da tabela na base de dados
        entity.ToTable("AtribuicaoResponsavel", "dbo");

        // Chave primária
        entity.HasKey(e => e.Id);

        // Identificador gerado automaticamente pelo SQL
        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        // Datas da atribuição
        entity.Property(e => e.DataInicio)
            .HasColumnType("date")
            .IsRequired();

        entity.Property(e => e.DataFim)
            .HasColumnType("date")
            .IsRequired(false);

        // Relação com o colaborador
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.ColaboradorId)
            .OnDelete(DeleteBehavior.NoAction);

        // Relação com o responsável
        entity.HasOne<Utilizador>()
            .WithMany()
            .HasForeignKey(e => e.ResponsavelId)
            .OnDelete(DeleteBehavior.NoAction);

        // Um colaborador só pode ter um responsável atual
        entity.HasIndex(e => e.ColaboradorId)
            .IsUnique()
            .HasFilter("[DataFim] IS NULL")
            .HasDatabaseName(
                "UX_AtribuicaoResponsavel_ChefeAtual");

        // Índice para consultar o histórico
        entity.HasIndex(e => new
            {
                e.ColaboradorId,
                e.DataInicio,
                e.DataFim
            })
            .HasDatabaseName(
                "IX_AtribuicaoResponsavel_Colaborador_Datas");

        // Índice para consultar a equipa de um responsável
        entity.HasIndex(e => new
            {
                e.ResponsavelId,
                e.DataFim
            })
            .IncludeProperties(e => e.ColaboradorId)
            .HasDatabaseName(
                "IX_AtribuicaoResponsavel_Responsavel");
    }
}
