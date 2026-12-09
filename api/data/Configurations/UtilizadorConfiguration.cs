
using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class UtilizadorConfiguration
    : IEntityTypeConfiguration<Utilizador>
{
    public void Configure(EntityTypeBuilder<Utilizador> entity)
    {
        entity.ToTable("Utilizador", "dbo");

        entity.HasKey(e => e.Id);

        entity.Property(e => e.Id)
            .ValueGeneratedOnAdd();

        entity.Property(e => e.Nome)
            .HasMaxLength(150)
            .IsRequired();

        entity.Property(e => e.Email)
            .HasMaxLength(256)
            .IsRequired();

        entity.Property(e => e.IdContaMicrosoft)
            .HasColumnType("uniqueidentifier")
            .IsRequired();

        entity.Property(e => e.Perfil)
            .HasColumnType("tinyint")
            .HasDefaultValue((byte)1)
            .IsRequired();

        entity.Property(e => e.DataAdmissao)
            .HasColumnType("date")
            .IsRequired();

        entity.HasOne(e => e.Departamento)
            .WithMany()
            .HasForeignKey(e => e.DepartamentoId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Utilizador_Departamento");

        entity.Property(e => e.Ativo)
            .HasColumnType("bit")
            .HasDefaultValue(true)
            .IsRequired();

        entity.Property(e => e.CriadoEm)
            .HasColumnType("datetime2(0)")
            .HasDefaultValueSql("SYSUTCDATETIME()")
            .ValueGeneratedOnAdd();

        entity.HasAlternateKey(e => e.Email)
            .HasName("UQ_Utilizador_Email");

        entity.HasAlternateKey(e => e.IdContaMicrosoft)
            .HasName("UQ_Utilizador_ContaMicrosoft");

    }
}
