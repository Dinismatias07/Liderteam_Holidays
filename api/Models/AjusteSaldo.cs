
namespace Liderteam.Holidays.Api.Models;

public class AjusteSaldo
{
    public int Id { get; set; }

    public int SaldoFeriasId { get; set; }

    public int Dias { get; set; }

    public string Motivo { get; set; } = "";

    public int AutorId { get; set; }

    public DateTime CriadoEm { get; set; }
}
