using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Endpoints;

/// <summary>Organizer tools: approving logins, admin rights, and keeping the roster tidy.</summary>
public static class AdminEndpoints
{
    public record UserDto(int Id, string? Email, string? DisplayName, string Role, string LinkStatus,
        int? PlayerId, string? PlayerName, DateTimeOffset CreatedAt, DateTimeOffset LastSeenAt);

    public record RoleRequest(UserRole Role);
    public record AssignRequest(int? PlayerId);
    public record PlayerRequest(string Name);
    public record UpdatePlayerRequest(string Name, bool IsActive);
    public record PlayerAdminDto(int Id, string Name, bool IsActive, List<string> Aliases, string? LinkedEmail);

    private static UserDto ToDto(AppUser u) => new(u.Id, u.Email, u.DisplayName, u.Role.ToString(), u.LinkStatus.ToString(),
        u.PlayerId, u.Player?.Name, u.CreatedAt, u.LastSeenAt);

    private static IResult Conflict(string msg) => Results.Problem(msg, statusCode: StatusCodes.Status409Conflict);

    public static void MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var admin = app.MapGroup("/api/admin").RequireAuthorization().RequireAdmin();

        // ---- accounts
        admin.MapGet("/users", async (AppDbContext db, CancellationToken ct) =>
            (await db.Users.Include(u => u.Player).ToListAsync(ct))
                .OrderBy(u => u.LinkStatus == LinkStatus.Pending ? 0 : 1)
                .ThenBy(u => u.Role == UserRole.Admin ? 0 : 1)
                .ThenBy(u => u.Player?.Name ?? u.DisplayName ?? u.Email ?? "", Queries.HungarianOrder)
                .Select(ToDto).ToList());

        admin.MapPost("/users/{id:int}/approve", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var u = await db.Users.Include(x => x.Player).SingleOrDefaultAsync(x => x.Id == id, ct);
            if (u is null) return Results.NotFound();
            if (u.PlayerId is null) return Conflict("Nincs kiválasztott név.");
            u.LinkStatus = LinkStatus.Approved;
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(u));
        });

        // Reject a request or unlink: the login goes back to choosing a name.
        admin.MapPost("/users/{id:int}/unlink", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var u = await db.Users.SingleOrDefaultAsync(x => x.Id == id, ct);
            if (u is null) return Results.NotFound();
            u.PlayerId = null;
            u.LinkStatus = LinkStatus.None;
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(u));
        });

        // Link a login to a player directly (approved at once).
        admin.MapPut("/users/{id:int}/player", async (int id, AssignRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var u = await db.Users.SingleOrDefaultAsync(x => x.Id == id, ct);
            if (u is null) return Results.NotFound();
            if (req.PlayerId is { } pid)
            {
                var p = await db.Players.SingleOrDefaultAsync(x => x.Id == pid, ct);
                if (p is null) return Results.NotFound();
                if (await db.Users.AnyAsync(x => x.PlayerId == pid && x.Id != id, ct)) return Conflict("Ehhez a névhez már másik fiók tartozik.");
                u.PlayerId = pid;
                u.Player = p;
                u.LinkStatus = LinkStatus.Approved;
            }
            else
            {
                u.PlayerId = null;
                u.LinkStatus = LinkStatus.None;
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(u));
        });

        admin.MapPut("/users/{id:int}/role", async (int id, RoleRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var u = await db.Users.Include(x => x.Player).SingleOrDefaultAsync(x => x.Id == id, ct);
            if (u is null) return Results.NotFound();
            if (u.Role == UserRole.Admin && req.Role != UserRole.Admin
                && await db.Users.CountAsync(x => x.Role == UserRole.Admin, ct) <= 1)
                return Conflict("Legalább egy szervezőnek maradnia kell.");
            u.Role = req.Role;
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDto(u));
        });

        // ---- roster
        admin.MapGet("/players", async (AppDbContext db, CancellationToken ct) =>
        {
            var links = await db.Users.Where(u => u.PlayerId != null)
                .Select(u => new { u.PlayerId, u.Email, u.DisplayName }).ToListAsync(ct);
            return (await db.Players.ToListAsync(ct))
                .OrderBy(p => p.IsActive ? 0 : 1).ThenBy(p => p.Name, Queries.HungarianOrder)
                .Select(p =>
                {
                    var l = links.FirstOrDefault(x => x.PlayerId == p.Id);
                    return new PlayerAdminDto(p.Id, p.Name, p.IsActive, p.Aliases, l?.Email ?? l?.DisplayName);
                })
                .ToList();
        });

        admin.MapPost("/players", async (PlayerRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var name = Clean(req.Name);
            if (name.Length < 2) return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["Adj meg egy nevet."] });
            var key = NameMatcher.Key(name);
            var existing = (await db.Players.ToListAsync(ct)).FirstOrDefault(p => NameMatcher.Key(p.Name) == key);
            if (existing is not null) return Conflict($"Már van ilyen játékos: {existing.Name}.");
            var p = new Player { Name = name };
            db.Players.Add(p);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new PlayerAdminDto(p.Id, p.Name, p.IsActive, p.Aliases, null));
        });

        // Rename (old name is kept as an alias for imports) or hide a player who no longer plays.
        admin.MapPut("/players/{id:int}", async (int id, UpdatePlayerRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var p = await db.Players.SingleOrDefaultAsync(x => x.Id == id, ct);
            if (p is null) return Results.NotFound();
            var name = Clean(req.Name);
            if (name.Length < 2) return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["Adj meg egy nevet."] });
            if (name != p.Name)
            {
                if (await db.Players.AnyAsync(x => x.Id != id && x.Name == name, ct)) return Conflict("Már van ilyen nevű játékos.");
                if (p.Aliases.All(a => NameMatcher.Key(a) != NameMatcher.Key(p.Name))) p.Aliases = [.. p.Aliases, p.Name];
                p.Name = name;
            }
            p.IsActive = req.IsActive;
            await db.SaveChangesAsync(ct);
            var link = await db.Users.Where(u => u.PlayerId == id).Select(u => u.Email ?? u.DisplayName).FirstOrDefaultAsync(ct);
            return Results.Ok(new PlayerAdminDto(p.Id, p.Name, p.IsActive, p.Aliases, link));
        });
    }

    private static string Clean(string? s) => string.Join(' ', (s ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}
