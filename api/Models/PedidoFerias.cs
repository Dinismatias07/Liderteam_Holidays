
namespace Liderteam.Holidays.Api.Models;

public class PedidoFerias
{
    public int Id { get; set; }

    public int UtilizadorId { get; set; }

    public int? ResponsavelId { get; set; }

    public DateOnly DataInicio { get; set; }

    public DateOnly DataFim { get; set; }

    public short Ano { get; set; }

    public int? DiasUteis { get; set; }

    public byte Estado { get; set; } = 1;

    public string? Observacao { get; set; }

    public DateTime CriadoEm { get; set; }
}
