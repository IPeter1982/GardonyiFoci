using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;
using static FociKassza.Api.Endpoints.Queries;

namespace FociKassza.Api.Endpoints;

/// <summary>"Névsor a Facebook-eseményből": paste the guest list, check the matches, add everyone.</summary>
public static class ImportEndpoints
{
    public static void MapImportEndpoints(this IEndpointRouteBuilder app)
    {
        var admin = app.MapGroup("/api/sessions/{id:int}/import").RequireAuthorization().RequireAdmin();

        admin.MapPost("/preview", async (int id, ImportPreviewRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var present = await db.Attendances.Where(a => a.SessionId == id).Select(a => a.PlayerId).ToListAsync(ct);
            if (!await db.Sessions.AnyAsync(s => s.Id == id, ct)) return Results.NotFound();
            var roster = await Roster(db, ct);
            var res = NameMatcher.Parse(req.Text, roster);
            var rows = res.Rows.Select(r => new ImportPreviewRow(r.FbName, r.Kind.ToString(), r.PlayerId, r.PlayerName,
                r.PlayerId is { } pid && present.Contains(pid))).ToList();
            return Results.Ok(new ImportPreviewResponse(rows, res.Skipped));
        });

        admin.MapPost("", async (int id, ImportRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            if (s is null) return Results.NotFound();
            if (req.Rows.Any(r => string.IsNullOrWhiteSpace(r.FbName) || r.FbName.Length > 120))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["rows"] = ["Érvénytelen név."] });

            var players = await db.Players.ToListAsync(ct);
            var inSession = s.Attendances.Select(a => a.Player).ToHashSet();
            int added = 0, created = 0;

            foreach (var r in req.Rows)
            {
                var fbName = string.Join(' ', r.FbName.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
                Player? p;
                if (r.PlayerId is { } pid)
                {
                    p = players.SingleOrDefault(x => x.Id == pid);
                    if (p is null) return Results.ValidationProblem(new Dictionary<string, string[]> { ["rows"] = ["Ismeretlen játékos."] });
                    // Remember this spelling so next time it matches without asking.
                    var key = NameMatcher.Key(fbName);
                    if (key != NameMatcher.Key(p.Name) && p.Aliases.All(a => NameMatcher.Key(a) != key))
                        p.Aliases = [.. p.Aliases, fbName];
                }
                else
                {
                    // Re-use a player with the same name instead of creating a duplicate.
                    p = players.FirstOrDefault(x => NameMatcher.Key(x.Name) == NameMatcher.Key(fbName));
                    if (p is null)
                    {
                        p = new Player { Name = fbName };
                        db.Players.Add(p);
                        players.Add(p);
                        created++;
                    }
                }

                if (!inSession.Add(p)) continue;
                db.Attendances.Add(new Attendance { Session = s, Player = p });
                added++;
            }

            await db.SaveChangesAsync(ct);
            var fresh = (await LoadSession(db, id, ct))!;
            return Results.Ok(new ImportResponse(added, created, ToDetail(fresh, Clock.Today(time))));
        });
    }

    private static async Task<List<RosterEntry>> Roster(AppDbContext db, CancellationToken ct) =>
        (await db.Players.Where(p => p.IsActive).OrderBy(p => p.Id).ToListAsync(ct))
            .Select(p => new RosterEntry(p.Id, p.Name, p.Aliases)).ToList();
}
