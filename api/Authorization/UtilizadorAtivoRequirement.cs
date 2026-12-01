using System.Security.Claims;
using Liderteam.Holidays.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;

namespace Liderteam.Holidays.Api.Authorization;

public sealed class UtilizadorAtivoRequirement : IAuthorizationRequirement;

public sealed class UtilizadorAtivoHandler(HolidaysDbContext db)
    : AuthorizationHandler<UtilizadorAtivoRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        UtilizadorAtivoRequirement requirement)
    {
        var objectId = context.User.FindFirst("oid")?.Value
            ?? context.User.FindFirst("http://schemas.microsoft.com/identity/claims/objectidentifier")?.Value;

        if (!Guid.TryParse(objectId, out var accountId))
        {
            return;
        }

        var isActive = await db.Utilizadores.AnyAsync(
            user => user.IdContaMicrosoft == accountId && user.Ativo);

        if (isActive)
        {
            context.Succeed(requirement);
        }
    }
}
