using System.Globalization;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Endpoints;

/// <summary>Shared loading and mapping for the session, summary and table endpoints.</summary>
public static class Queries
{
    public static readonly StringComparer HungarianOrder =
        StringComparer.Create(CultureInfo.GetCultureInfo("hu-HU"), ignoreCase: true);

    public static Task<Season?> CurrentSeason(AppDbContext db, CancellationToken ct) =>
        db.Seasons.OrderByDescending(s => s.IsCurrent).ThenByDescending(s => s.Id).FirstOrDefaultAsync(ct);

    public static SeasonDto ToDto(this Season s) => new(s.Id, s.Name, s.BaseFee);

    public static Line ToLine(this Attendance a) => new(a.PlayerId, a.PaidAmount, a.Method, a.CustomFee);

    public static int FeeOf(Session s, Season season) => Ledger.SessionFee(season.BaseFee, s.FeeOverride);

    public static SessionTotals TotalsOf(Session s, Season season) =>
        Ledger.Totals(s.Attendances.Select(ToLine), FeeOf(s, season));

    /// <summary>Loads the season's sessions with attendance (and player names), ordered by date.</summary>
    public static Task<List<Session>> SeasonSessions(AppDbContext db, int seasonId, CancellationToken ct) =>
        db.Sessions.Where(s => s.SeasonId == seasonId)
            .Include(s => s.Attendances).ThenInclude(a => a.Player)
            .OrderBy(s => s.Date).ThenBy(s => s.StartTime)
            .AsSplitQuery()
            .ToListAsync(ct);

    public static Task<Session?> LoadSession(AppDbContext db, int id, CancellationToken ct) =>
        db.Sessions.Include(s => s.Season)
            .Include(s => s.Attendances).ThenInclude(a => a.Player)
            .AsSplitQuery()
            .SingleOrDefaultAsync(s => s.Id == id, ct);

    public static SessionListItem ToListItem(Session s, Season season, DateOnly today) => new(
        s.Id, s.Date, s.StartTime, s.EndTime, FeeOf(s, season), s.FeeOverride is not null, s.SpecialReason,
        s.Date <= today, TotalsDto.From(TotalsOf(s, season)));

    public static SessionDetail ToDetail(Session s, DateOnly today)
    {
        var fee = FeeOf(s, s.Season);
        var rows = s.Attendances
            .OrderBy(a => a.Player.Name, HungarianOrder)
            .Select(a =>
            {
                var l = a.ToLine();
                return new AttendanceRow(a.PlayerId, a.Player.Name, a.PaidAmount, a.Method?.ToString(), a.CustomFee,
                    Ledger.Expected(l, fee), Ledger.Status(l, fee).ToString(), a.Note);
            })
            .ToList();
        return new SessionDetail(s.Id, s.Date, s.StartTime, s.EndTime, s.Season.BaseFee, fee, s.FeeOverride,
            s.FeeOverride is not null, s.SpecialReason, s.Date <= today, TotalsDto.From(TotalsOf(s, s.Season)), rows);
    }

    public static AttendanceSnapshotRow Snapshot(Attendance a) =>
        new(a.PlayerId, a.PaidAmount, a.Method, a.CustomFee, a.Note);
}
