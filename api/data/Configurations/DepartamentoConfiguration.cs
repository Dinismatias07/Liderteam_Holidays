using Liderteam.Holidays.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Liderteam.Holidays.Api.Data.Configurations;

public class DepartamentoConfiguration : IEntityTypeConfiguration<Departamento>
{
    public void Configure(EntityTypeBuilder<Departamento> entity)
    {
        entity.ToTable("Departamento", "dbo");

        entity.HasKey(departamento => departamento.Id)
            .HasName("PK_Departamento");

        entity.Property(departamento => departamento.Id).UseIdentityColumn();
        entity.Property(departamento => departamento.Nome).HasMaxLength(100).IsRequired();

        entity.HasIndex(departamento => departamento.Nome)
            .IsUnique()
            .HasDatabaseName("UX_Departamento_Nome");
    }
}
