using Liderteam.Holidays.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Liderteam.Holidays.Api.Services;

internal static class EncaminhamentoFerias
{
    private const byte PerfilResponsavel = 2;
    private const byte PerfilAdministrador = 3;

    public static async Task<int?> ObterResponsavelAsync(
        HolidaysDbContext db, IConfiguration configuracao, int titularId, DateOnly hoje,
        CancellationToken cancellationToken)
    {
        var responsavelAtual = await db.AtribuicoesResponsavel
            .Where(a => a.ColaboradorId == titularId && a.DataInicio <= hoje && a.DataFim == null)
            .Select(a => (int?)a.ResponsavelId)
            .SingleOrDefaultAsync(cancellationToken);

        var responsavelId = responsavelAtual ?? configuracao.GetValue<int?>("Ferias:AprovadorPorDefeitoId");
        if (responsavelId is null || responsavelId == titularId)
        {
            return null;
        }

        return await db.Utilizadores
            .Where(u => u.Id == responsavelId && u.Ativo &&
                (u.Perfil == PerfilResponsavel || u.Perfil == PerfilAdministrador))
            .Select(u => (int?)u.Id)
            .SingleOrDefaultAsync(cancellationToken);
    }
}
