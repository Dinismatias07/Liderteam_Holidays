
namespace Liderteam.Holidays.Api.Models;

public class Notificacao
{
    public int Id { get; set; }

    public int DestinatarioId { get; set; }

    public byte Tipo { get; set; }

    public int? PedidoFeriasId { get; set; }

    public int? PedidoCancelamentoId { get; set; }

    public DateTime CriadaEm { get; set; }

    public DateTime? LidaEm { get; set; }
}
