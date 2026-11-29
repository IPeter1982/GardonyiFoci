using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Endpoints;

public static class MeEndpoints
{
    public record MeDto(int Id, string? Email, string? DisplayName, string Role, string LinkStatus, int? PlayerId, string? PlayerName);

    public record PlayerDto(int Id, string Name);

    public static void MapMeEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").RequireAuthorization();

        api.MapGet("/me", async (HttpContext http, AppDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            var u = await CurrentUser.GetOrCreateAsync(http.User, db, config, ct);
            return new MeDto(u.Id, u.Email, u.DisplayName, u.Role.ToString(), u.LinkStatus.ToString(), u.PlayerId, u.Player?.Name);
        });

        api.MapGet("/players", async (AppDbContext db, CancellationToken ct) =>
            await db.Players.Where(p => p.IsActive)
                .OrderBy(p => p.Name)
                .Select(p => new PlayerDto(p.Id, p.Name))
                .ToListAsync(ct));
    }
}
