using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;
using static FociKassza.Api.Endpoints.Queries;

namespace FociKassza.Api.Endpoints;

public static class MeEndpoints
{
    public record MeDto(int Id, string? Email, string? DisplayName, string Role, string LinkStatus, int? PlayerId, string? PlayerName);

    /// <summary>Roster entry; <see cref="Taken"/> means another login already claimed this name.</summary>
    public record PlayerDto(int Id, string Name, bool Taken = false);

    public record LinkRequest(int PlayerId);

    public static MeDto ToMe(AppUser u) =>
        new(u.Id, u.Email, u.DisplayName, u.Role.ToString(), u.LinkStatus.ToString(), u.PlayerId, u.Player?.Name);

    public static void MapMeEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").RequireAuthorization();

        api.MapGet("/me", async (HttpContext http, AppDbContext db, IConfiguration config, CancellationToken ct) =>
            ToMe(await CurrentUser.GetOrCreateAsync(http.User, db, config, ct)));

        api.MapGet("/players", async (HttpContext http, AppDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            var me = await CurrentUser.GetOrCreateAsync(http.User, db, config, ct);
            var taken = await db.Users.Where(u => u.PlayerId != null && u.Id != me.Id).Select(u => u.PlayerId!.Value).ToListAsync(ct);
            var players = await db.Players.Where(p => p.IsActive).ToListAsync(ct);
            return players.OrderBy(p => p.Name, HungarianOrder)
                .Select(p => new PlayerDto(p.Id, p.Name, taken.Contains(p.Id)))
                .ToList();
        });

        // "Ez vagyok én": a player claims their name; an admin approves it. Admins are linked at once.
        api.MapPost("/me/link", async (LinkRequest req, HttpContext http, AppDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            var me = await CurrentUser.GetOrCreateAsync(http.User, db, config, ct);
            if (me.LinkStatus == LinkStatus.Approved && me.Role != UserRole.Admin)
                return Results.Problem("A fiókod már össze van kötve. Ha rossz név, szólj a szervezőnek.", statusCode: 409);
            var player = await db.Players.SingleOrDefaultAsync(p => p.Id == req.PlayerId && p.IsActive, ct);
            if (player is null) return Results.NotFound();
            if (await db.Users.AnyAsync(u => u.PlayerId == player.Id && u.Id != me.Id, ct))
                return Results.Problem("Ezt a nevet már valaki más választotta.", statusCode: 409);

            me.PlayerId = player.Id;
            me.Player = player;
            me.LinkStatus = me.Role == UserRole.Admin ? LinkStatus.Approved : LinkStatus.Pending;
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToMe(me));
        });

        api.MapDelete("/me/link", async (HttpContext http, AppDbContext db, IConfiguration config, CancellationToken ct) =>
        {
            var me = await CurrentUser.GetOrCreateAsync(http.User, db, config, ct);
            if (me.LinkStatus == LinkStatus.Approved && me.Role != UserRole.Admin)
                return Results.Problem("Jóváhagyott kapcsolatot csak a szervező bonthat.", statusCode: 409);
            me.PlayerId = null;
            me.Player = null;
            me.LinkStatus = LinkStatus.None;
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToMe(me));
        });
    }
}
