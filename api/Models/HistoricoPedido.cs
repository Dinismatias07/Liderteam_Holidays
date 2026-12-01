
namespace Liderteam.Holidays.Api.Models;

public class HistoricoPedido
{
    public int Id { get; set; }

    public int PedidoFeriasId { get; set; }

    public byte EstadoAnterior { get; set; }

    public byte EstadoNovo { get; set; }

    public int AutorId { get; set; }

    public DateTime OcorridoEm { get; set; }

    public string? Observacao { get; set; }
}
