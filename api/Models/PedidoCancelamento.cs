
namespace Liderteam.Holidays.Api.Models;

public class PedidoCancelamento
{
    public int Id { get; set; }

    public int PedidoFeriasId { get; set; }

    public string Motivo { get; set; } = "";

    public DateTime SolicitadoEm { get; set; }

    public int ResponsavelId { get; set; }

    public byte Estado { get; set; } = 1;

    public DateTime? DecididoEm { get; set; }

    public string? MotivoDecisao { get; set; }
}
