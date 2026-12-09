namespace Liderteam.Holidays.Api.Models;

public class Utilizador
{
    public int Id { get; set; }

    public string Nome { get; set; } = "";

    public string Email { get; set; } = "";

    public Guid IdContaMicrosoft { get; set; }

    public byte Perfil { get; set; } = 1;

    public int? DepartamentoId { get; set; }

    public Departamento? Departamento { get; set; }

    public DateOnly DataAdmissao { get; set; }

    public bool Ativo { get; set; } = true;

    public DateTime CriadoEm { get; set; }
}
