using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

namespace Liderteam.Holidays.Api.Services;

public sealed class EntraDirectoryService(IHttpClientFactory clients, IConfiguration configuration)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    public async Task<IReadOnlyList<ContaEntra>?> PesquisarAsync(string pesquisa, CancellationToken ct)
    {
        var client = clients.CreateClient("MicrosoftGraph");
        var token = await ObterTokenAsync(client, ct);
        var termo = pesquisa.Replace("'", "''", StringComparison.Ordinal);
        var filtro = $"startsWith(displayName,'{termo}') or startsWith(mail,'{termo}') or startsWith(userPrincipalName,'{termo}')";
        var url = "https://graph.microsoft.com/v1.0/users?$filter=" + Uri.EscapeDataString(filtro) +
                  "&$select=id,displayName,mail,userPrincipalName,accountEnabled&$top=50";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await client.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
        {
            throw new EntraIndisponivelException($"Microsoft Graph respondeu {(int)response.StatusCode}.");
        }

        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        var resultado = await JsonSerializer.DeserializeAsync<GraphListaUtilizadores>(stream, JsonOptions, ct);
        return resultado?.Value?.Where(u => u.AccountEnabled && Guid.TryParse(u.Id, out _))
            .Select(u => new ContaEntra(Guid.Parse(u.Id!), u.DisplayName ?? "", u.Mail ?? u.UserPrincipalName ?? ""))
            .Where(u => u.Email.Length > 0)
            .ToArray() ?? [];
    }

    public async Task<ContaEntra?> ObterAsync(Guid id, CancellationToken ct)
    {
        var client = clients.CreateClient("MicrosoftGraph");
        var token = await ObterTokenAsync(client, ct);
        using var request = new HttpRequestMessage(HttpMethod.Get,
            $"https://graph.microsoft.com/v1.0/users/{id:D}?$select=id,displayName,mail,userPrincipalName,accountEnabled");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await client.SendAsync(request, ct);
        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
        if (!response.IsSuccessStatusCode)
        {
            throw new EntraIndisponivelException($"Microsoft Graph respondeu {(int)response.StatusCode}.");
        }

        var user = await response.Content.ReadFromJsonAsync<GraphUtilizador>(cancellationToken: ct);
        if (user is null || !user.AccountEnabled || !Guid.TryParse(user.Id, out var objectId))
        {
            return null;
        }
        return new ContaEntra(objectId, user.DisplayName ?? "", user.Mail ?? user.UserPrincipalName ?? "");
    }

    private async Task<string> ObterTokenAsync(HttpClient client, CancellationToken ct)
    {
        var tenant = configuration["Graph:TenantId"] ?? configuration["AzureAd:TenantId"];
        var clientId = configuration["Graph:ClientId"];
        var secret = configuration["Graph:ClientSecret"];
        if (string.IsNullOrWhiteSpace(tenant) || string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(secret))
        {
            throw new EntraIndisponivelException("Configuração Graph:TenantId, Graph:ClientId e Graph:ClientSecret em falta.");
        }

        using var response = await client.PostAsync(
            $"https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token",
            new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["client_id"] = clientId,
                ["client_secret"] = secret,
                ["scope"] = "https://graph.microsoft.com/.default",
                ["grant_type"] = "client_credentials"
            }), ct);
        if (!response.IsSuccessStatusCode)
        {
            throw new EntraIndisponivelException("Não foi possível obter um token para o Microsoft Graph.");
        }
        var token = await response.Content.ReadFromJsonAsync<TokenGraph>(cancellationToken: ct);
        return token?.AccessToken ?? throw new EntraIndisponivelException("O Microsoft Entra não devolveu um token válido.");
    }

    private sealed record GraphListaUtilizadores(GraphUtilizador[]? Value);
    private sealed record GraphUtilizador(string? Id, string? DisplayName, string? Mail, string? UserPrincipalName, bool AccountEnabled);
    private sealed record TokenGraph(string? AccessToken);
}

public sealed record ContaEntra(Guid Id, string Nome, string Email);
public sealed class EntraIndisponivelException(string message) : Exception(message);
