
namespace Liderteam.Holidays.Api.Models;

public class AtribuicaoResponsavel
{
    public int Id { get; set; }

    public int ColaboradorId { get; set; }

    public int ResponsavelId { get; set; }

    public DateOnly DataInicio { get; set; }

    public DateOnly? DataFim { get; set; }
}
