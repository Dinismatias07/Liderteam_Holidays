
using Liderteam.Holidays.Api.Data;
using Liderteam.Holidays.Api.Services;
using Liderteam.Holidays.Api.Authorization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Identity.Web;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// Ativa o suporte para os nossos controllers.
builder.Services.AddControllers();
builder.Services.AddHttpClient<OpenHolidaysService>(cliente =>
{
    cliente.BaseAddress = new Uri("https://openholidaysapi.org/");
    cliente.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddHttpClient("MicrosoftGraph", cliente => cliente.Timeout = TimeSpan.FromSeconds(10));
builder.Services.AddScoped<EntraDirectoryService>();

// Permite descobrir os endpoints da API.
builder.Services.AddEndpointsApiExplorer();

var azureAd = builder.Configuration.GetRequiredSection("AzureAd");
const string delegatedScope = "access_as_user";

// Valida tokens Microsoft emitidos para esta API.
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddMicrosoftIdentityWebApi(azureAd);

// Exige uma sessão válida, o scope da API e o identificador Entra do utilizador.
var apiPolicy = new AuthorizationPolicyBuilder(JwtBearerDefaults.AuthenticationScheme)
    .RequireAuthenticatedUser()
    .AddRequirements(new UtilizadorAtivoRequirement())
    .RequireAssertion(context =>
    {
        var scopes = context.User.FindFirst("scp")?.Value
            ?? context.User.FindFirst("http://schemas.microsoft.com/identity/claims/scope")?.Value
            ?? string.Empty;
        var tenantId = context.User.FindFirst("tid")?.Value
            ?? context.User.FindFirst("http://schemas.microsoft.com/identity/claims/tenantid")?.Value;
        var objectId = context.User.FindFirst("oid")?.Value
            ?? context.User.FindFirst("http://schemas.microsoft.com/identity/claims/objectidentifier")?.Value;

        return scopes.Split(' ', StringSplitOptions.RemoveEmptyEntries)
                   .Contains(delegatedScope, StringComparer.Ordinal)
            && string.Equals(tenantId, azureAd["TenantId"], StringComparison.OrdinalIgnoreCase)
            && Guid.TryParse(objectId, out var id) && id != Guid.Empty;
    })
    .Build();

builder.Services.AddAuthorization(options =>
{
    options.DefaultPolicy = apiPolicy;
    options.FallbackPolicy = apiPolicy;
});
builder.Services.AddScoped<IAuthorizationHandler, UtilizadorAtivoHandler>();

// Configura o login OAuth do Swagger apenas no ambiente de desenvolvimento.
const string securityScheme = "MicrosoftEntra";
var swaggerScope = $"api://{azureAd["ClientId"]}/{delegatedScope}";

builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition(securityScheme, new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.OAuth2,
        Flows = new OpenApiOAuthFlows
        {
            AuthorizationCode = new OpenApiOAuthFlow
            {
                AuthorizationUrl = new Uri($"{azureAd["Instance"]}{azureAd["TenantId"]}/oauth2/v2.0/authorize"),
                TokenUrl = new Uri($"{azureAd["Instance"]}{azureAd["TenantId"]}/oauth2/v2.0/token"),
                Scopes = new Dictionary<string, string>
                {
                    [swaggerScope] = "Aceder à API em nome do utilizador."
                }
            }
        }
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference(securityScheme, document)] = [swaggerScope]
    });
});

// Lê a configuração da ligação.
var connectionString =
    builder.Configuration.GetConnectionString("LiderteamHolidays")
    ?? throw new InvalidOperationException(
        "Falta configurar a ligação LiderteamHolidays.");

// Lê a palavra-passe guardada na configuração privada.
var password =
    builder.Configuration["DatabasePassword"]
    ?? throw new InvalidOperationException(
        "Falta configurar DatabasePassword.");

// Junta a palavra-passe à configuração da ligação.
var sqlConnection = new SqlConnectionStringBuilder(connectionString)
{
    Password = password
};

// Configura o acesso à base de dados através do EF Core.
builder.Services.AddDbContext<HolidaysDbContext>(options =>
    options.UseSqlServer(sqlConnection.ConnectionString));

var app = builder.Build();

// Disponibiliza o Swagger apenas em desenvolvimento.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.OAuthClientId(builder.Configuration["Swagger:ClientId"]);
        options.OAuthScopes(swaggerScope);
        options.OAuthUsePkce();
        options.OAuthAdditionalQueryStringParams(new Dictionary<string, string>
        {
            ["prompt"] = "select_account"
        });
    });
}

app.UseAuthentication();
app.UseAuthorization();

// Disponibiliza os endereços dos controllers.
app.MapControllers();

app.Run();
