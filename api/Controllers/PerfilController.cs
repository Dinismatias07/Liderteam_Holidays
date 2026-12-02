using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;

namespace Liderteam.Holidays.Api.Controllers.Perfil;

[ApiController]
[Authorize]
[Route("api/me")]
public sealed class PerfilController(HolidaysDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PerfilPessoalResponse>> Consultar(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.GetObjectId(), out var idContaMicrosoft))
        {
            return Forbid();
        }

        var perfil = await db.Utilizadores
            .AsNoTracking()
            .Where(utilizador => utilizador.IdContaMicrosoft == idContaMicrosoft && utilizador.Ativo)
            .Select(utilizador => new PerfilPessoalResponse(
                utilizador.Id,
                utilizador.Nome,
                utilizador.Email,
                utilizador.Perfil,
                utilizador.DataAdmissao,
                (from atribuicao in db.AtribuicoesResponsavel
                 join responsavel in db.Utilizadores on atribuicao.ResponsavelId equals responsavel.Id
                 where atribuicao.ColaboradorId == utilizador.Id && atribuicao.DataFim == null
                 select new ResponsavelAtualResponse(responsavel.Id, responsavel.Nome))
                .FirstOrDefault()))
            .SingleOrDefaultAsync(cancellationToken);

        if (perfil is null)
        {
            return Forbid();
        }

        return Ok(perfil);
    }
}

public sealed record PerfilPessoalResponse(
    int Id,
    string Nome,
    string Email,
    byte Perfil,
    DateOnly DataAdmissao,
    ResponsavelAtualResponse? ResponsavelAtual);

public sealed record ResponsavelAtualResponse(int Id, string Nome);
