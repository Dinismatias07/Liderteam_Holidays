
namespace Liderteam.Holidays.Api.Models;

public class SaldoFerias
{
    public int Id { get; set; }

    public int UtilizadorId { get; set; }

    public short Ano { get; set; }

    public int DiasAtribuidos { get; set; }

    public int DiasTransitados { get; set; }

    public int DiasDisponiveis { get; set; }
}
