using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;
using static FociKassza.Api.Endpoints.Queries;

namespace FociKassza.Api.Endpoints;

public static class SessionEndpoints
{
    private static readonly TimeOnly DefaultStart = new(19, 0);
    private static readonly TimeOnly DefaultEnd = new(20, 30);

    public static void MapSessionEndpoints(this IEndpointRouteBuilder app)
    {
        var read = app.MapGroup("/api").RequireAuthorization().RequireMember();
        var admin = app.MapGroup("/api").RequireAuthorization().RequireAdmin();

        // ---- season
        read.MapGet("/season", async (AppDbContext db, CancellationToken ct) =>
            await CurrentSeason(db, ct) is { } s ? Results.Ok(s.ToDto()) : Results.NotFound());

        // A new base fee applies to future sessions and new ones; played sessions (today included) keep theirs.
        admin.MapPut("/season", async (UpdateSeasonRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(req.Name) || req.BaseFee < 0) return Results.ValidationProblem(new Dictionary<string, string[]>
                { ["season"] = ["A név nem lehet üres, a díj nem lehet negatív."] });
            var s = await CurrentSeason(db, ct);
            if (s is null) return Results.NotFound();
            s.Name = req.Name.Trim();
            s.BaseFee = req.BaseFee;
            var today = Clock.Today(time);
            await db.SaveChangesAsync(ct);
            await db.Sessions.Where(x => x.SeasonId == s.Id && x.Date > today)
                .ExecuteUpdateAsync(u => u.SetProperty(x => x.BaseFee, req.BaseFee), ct);
            return Results.Ok(s.ToDto());
        });

        // ---- sessions
        read.MapGet("/sessions", async (AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var season = await CurrentSeason(db, ct);
            if (season is null) return Results.NotFound();
            var today = Clock.Today(time);
            var sessions = await SeasonSessions(db, season.Id, ct);
            return Results.Ok(new SessionsResponse(season.ToDto(), today,
                sessions.Select(s => ToListItem(s, today)).ToList()));
        });

        read.MapGet("/sessions/{id:int}", async (int id, AppDbContext db, TimeProvider time, CancellationToken ct) =>
            await LoadSession(db, id, ct) is { } s ? Results.Ok(ToDetail(s, Clock.Today(time))) : Results.NotFound());

        admin.MapPost("/sessions", async (CreateSessionRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var season = await CurrentSeason(db, ct);
            if (season is null) return Results.NotFound();
            // New sessions copy the previous session's time slot.
            var last = await db.Sessions.Where(s => s.SeasonId == season.Id)
                .OrderByDescending(s => s.Date).FirstOrDefaultAsync(ct);
            var start = req.StartTime ?? last?.StartTime ?? DefaultStart;
            var end = req.EndTime ?? last?.EndTime ?? DefaultEnd;
            if (end <= start) return Invalid("time", "A vége legyen később, mint a kezdés.");

            var s = new Session { SeasonId = season.Id, Date = req.Date, StartTime = start, EndTime = end, BaseFee = season.BaseFee };
            db.Sessions.Add(s);
            await db.SaveChangesAsync(ct);
            var loaded = (await LoadSession(db, s.Id, ct))!;
            return Results.Created($"/api/sessions/{s.Id}", ToDetail(loaded, Clock.Today(time)));
        });

        admin.MapPut("/sessions/{id:int}", async (int id, UpdateSessionRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            if (s is null) return Results.NotFound();
            if (req.EndTime <= req.StartTime) return Invalid("time", "A vége legyen később, mint a kezdés.");
            if (req.FeeOverride is < 0) return Invalid("feeOverride", "A díj nem lehet negatív.");
            s.Date = req.Date;
            s.StartTime = req.StartTime;
            s.EndTime = req.EndTime;
            s.FeeOverride = req.FeeOverride;
            s.SpecialReason = (req.SpecialReason ?? "").Trim();
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDetail(s, Clock.Today(time)));
        });

        admin.MapDelete("/sessions/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var s = await db.Sessions.Include(x => x.Attendances).SingleOrDefaultAsync(x => x.Id == id, ct);
            if (s is null) return Results.NotFound();
            if (s.Attendances.Any(a => (a.PaidAmount ?? 0) > 0))
                return Results.Problem("Ezen az alkalmon már van rögzített befizetés.", statusCode: StatusCodes.Status409Conflict);
            db.Sessions.Remove(s);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---- attendance
        admin.MapPost("/sessions/{id:int}/attendance", async (int id, AddAttendeesRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            if (s is null) return Results.NotFound();
            var ids = req.PlayerIds.Distinct().ToList();
            var known = await db.Players.Where(p => ids.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
            if (known.Count != ids.Count) return Invalid("playerIds", "Ismeretlen játékos.");
            var have = s.Attendances.Select(a => a.PlayerId).ToHashSet();
            foreach (var pid in ids.Where(pid => !have.Contains(pid)))
                db.Attendances.Add(new Attendance { SessionId = s.Id, PlayerId = pid });
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDetail((await LoadSession(db, id, ct))!, Clock.Today(time)));
        });

        admin.MapPut("/sessions/{id:int}/attendance/{playerId:int}", async (int id, int playerId, AttendanceUpdate req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            if (req.PaidAmount is < 0 || req.CustomFee is < 0) return Invalid("amount", "Az összeg nem lehet negatív.");
            var s = await LoadSession(db, id, ct);
            var a = s?.Attendances.SingleOrDefault(x => x.PlayerId == playerId);
            if (s is null || a is null) return Results.NotFound();
            (a.PaidAmount, a.Method) = Ledger.NormalizePayment(req.PaidAmount, req.Method);
            a.CustomFee = req.CustomFee;
            a.Note = (req.Note ?? "").Trim();
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDetail(s, Clock.Today(time)));
        });

        admin.MapDelete("/sessions/{id:int}/attendance/{playerId:int}", async (int id, int playerId, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            var a = s?.Attendances.SingleOrDefault(x => x.PlayerId == playerId);
            if (s is null || a is null) return Results.NotFound();
            var previous = s.Attendances.Select(Snapshot).ToList();
            s.Attendances.Remove(a);
            db.Attendances.Remove(a);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new BulkChangeResponse(1, previous, ToDetail(s, Clock.Today(time))));
        });

        // Replaces the whole attendance list; used to undo "Mind készpénz" and "Nem volt ott".
        admin.MapPut("/sessions/{id:int}/attendance", async (int id, ReplaceAttendanceRequest req, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            if (s is null) return Results.NotFound();
            if (req.Rows.Select(r => r.PlayerId).Distinct().Count() != req.Rows.Count) return Invalid("rows", "Egy játékos csak egyszer szerepelhet.");
            if (req.Rows.Any(r => r.PaidAmount is < 0 || r.CustomFee is < 0)) return Invalid("amount", "Az összeg nem lehet negatív.");
            var ids = req.Rows.Select(r => r.PlayerId).ToList();
            if (await db.Players.CountAsync(p => ids.Contains(p.Id), ct) != ids.Count) return Invalid("rows", "Ismeretlen játékos.");

            var byPlayer = s.Attendances.ToDictionary(a => a.PlayerId);
            foreach (var gone in s.Attendances.Where(a => !ids.Contains(a.PlayerId)).ToList())
            {
                s.Attendances.Remove(gone);
                db.Attendances.Remove(gone);
            }
            foreach (var r in req.Rows)
            {
                if (!byPlayer.TryGetValue(r.PlayerId, out var a))
                {
                    a = new Attendance { SessionId = s.Id, PlayerId = r.PlayerId };
                    db.Attendances.Add(a);
                }
                (a.PaidAmount, a.Method) = Ledger.NormalizePayment(r.PaidAmount, r.Method);
                a.CustomFee = r.CustomFee;
                a.Note = (r.Note ?? "").Trim();
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(ToDetail((await LoadSession(db, id, ct))!, Clock.Today(time)));
        });

        // "Mind készpénz"
        admin.MapPost("/sessions/{id:int}/mark-all-paid", async (int id, AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var s = await LoadSession(db, id, ct);
            if (s is null) return Results.NotFound();
            var fee = FeeOf(s);
            var previous = s.Attendances.Select(Snapshot).ToList();
            var changed = 0;
            foreach (var a in s.Attendances)
            {
                var before = a.ToLine();
                var after = Ledger.MarkPaid(before, fee);
                if (after == before) continue;
                (a.PaidAmount, a.Method) = (after.PaidAmount, after.Method);
                changed++;
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(new BulkChangeResponse(changed, previous, ToDetail(s, Clock.Today(time))));
        });
    }

    private static IResult Invalid(string field, string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
