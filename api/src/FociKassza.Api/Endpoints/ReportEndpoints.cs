using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;
using static FociKassza.Api.Endpoints.Queries;

namespace FociKassza.Api.Endpoints;

/// <summary>Read-only season reports: the Összesítő and Játékosok tabs. Only played sessions count.</summary>
public static class ReportEndpoints
{
    public static void MapReportEndpoints(this IEndpointRouteBuilder app)
    {
        var read = app.MapGroup("/api").RequireAuthorization().RequireMember();

        read.MapGet("/summary", async (AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var season = await CurrentSeason(db, ct);
            if (season is null) return Results.NotFound();
            var today = Clock.Today(time);
            var played = (await SeasonSessions(db, season.Id, ct)).Where(s => s.Date <= today).ToList();

            var lines = played.SelectMany(s => s.Attendances.Select(a => (s, a))).ToList();
            var total = new SessionTotals(0, 0, 0, 0, 0, 0, 0, 0, 0);
            var rows = new List<SummarySessionRow>();
            foreach (var s in played)
            {
                var t = TotalsOf(s);
                rows.Add(new SummarySessionRow(s.Id, s.Date, s.FeeOverride is not null, TotalsDto.From(t)));
                total = new SessionTotals(total.Expected + t.Expected, total.Paid + t.Paid,
                    total.PaidCount + t.PaidCount, total.DueCount + t.DueCount, total.Headcount + t.Headcount,
                    total.Cash + t.Cash, total.Revolut + t.Revolut, total.CashCount + t.CashCount, total.RevolutCount + t.RevolutCount);
            }

            var debtors = lines
                .Select(x => (x.s, x.a, owed: Ledger.Owed(x.a.ToLine(), FeeOf(x.s))))
                .Where(x => x.owed > 0)
                .GroupBy(x => x.a.PlayerId)
                .Select(g => new DebtorRow(g.Key, g.First().a.Player.Name, g.Sum(x => x.owed),
                    g.Select(x => x.s.Date).OrderBy(d => d).ToList()))
                .OrderByDescending(d => d.Owed).ThenBy(d => d.Name, HungarianOrder)
                .ToList();

            var avg = played.Count == 0 ? 0 : Math.Round((double)total.Headcount / played.Count, 1);
            return Results.Ok(new SummaryResponse(season.ToDto(), played.Count, avg, TotalsDto.From(total), rows, debtors));
        });

        read.MapGet("/players/table", async (AppDbContext db, TimeProvider time, CancellationToken ct) =>
        {
            var season = await CurrentSeason(db, ct);
            if (season is null) return Results.NotFound();
            var today = Clock.Today(time);
            var played = (await SeasonSessions(db, season.Id, ct)).Where(s => s.Date <= today).ToList();
            var players = await db.Players.ToListAsync(ct);

            var rows = players.Select(p =>
            {
                var attended = 0;
                var owed = 0;
                var cells = played.Select(s =>
                {
                    var a = s.Attendances.SingleOrDefault(x => x.PlayerId == p.Id);
                    if (a is null) return new TableCell(s.Id, "Absent", null);
                    attended++;
                    var fee = FeeOf(s);
                    owed += Ledger.Owed(a.ToLine(), fee);
                    return new TableCell(s.Id, Ledger.Status(a.ToLine(), fee).ToString(),
                        (a.PaidAmount ?? 0) > 0 ? a.Method?.ToString() : null);
                }).ToList();
                return new TableRow(p.Id, p.Name, attended, owed, cells);
            })
            // Hidden players stay visible while they appear in this season's sessions.
            .Where(r => r.Attended > 0 || players.Single(p => p.Id == r.PlayerId).IsActive)
            // Debtors first, then regulars, players who never came this season last.
            .OrderByDescending(r => r.Owed).ThenByDescending(r => r.Attended > 0).ThenBy(r => r.Name, HungarianOrder)
            .ToList();

            return Results.Ok(new PlayerTableResponse(played.Select(s => new TableColumn(s.Id, s.Date)).ToList(), rows));
        });
    }
}
