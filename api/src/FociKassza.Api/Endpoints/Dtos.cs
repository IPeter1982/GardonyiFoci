using FociKassza.Api.Domain;

namespace FociKassza.Api.Endpoints;

public record SeasonDto(int Id, string Name, int BaseFee);
public record UpdateSeasonRequest(string Name, int BaseFee);

public record TotalsDto(
    int Expected, int Paid, int Diff, int PaidCount, int DueCount, int Headcount,
    int Cash, int Revolut, int CashCount, int RevolutCount, bool Settled)
{
    public static TotalsDto From(SessionTotals t) => new(
        t.Expected, t.Paid, t.Diff, t.PaidCount, t.DueCount, t.Headcount,
        t.Cash, t.Revolut, t.CashCount, t.RevolutCount, t.Settled);
}

public record SessionListItem(
    int Id, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime,
    int Fee, bool IsSpecial, string SpecialReason, bool Played, TotalsDto Totals);

public record SessionsResponse(SeasonDto Season, DateOnly Today, List<SessionListItem> Sessions);

public record AttendanceRow(
    int PlayerId, string Name, int? PaidAmount, string? Method, int? CustomFee,
    int Expected, string Status, string Note);

public record SessionDetail(
    int Id, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, int BaseFee, int Fee,
    int? FeeOverride, bool IsSpecial, string SpecialReason, bool Played, TotalsDto Totals,
    List<AttendanceRow> Attendance);

public record CreateSessionRequest(DateOnly Date, TimeOnly? StartTime, TimeOnly? EndTime);
public record UpdateSessionRequest(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, int? FeeOverride, string? SpecialReason);

public record AddAttendeesRequest(List<int> PlayerIds);
public record AttendanceUpdate(int? PaidAmount, PaymentMethod? Method, int? CustomFee, string? Note);
public record AttendanceSnapshotRow(int PlayerId, int? PaidAmount, PaymentMethod? Method, int? CustomFee, string? Note);
public record ReplaceAttendanceRequest(List<AttendanceSnapshotRow> Rows);

/// <summary>Result of a bulk change; <see cref="Previous"/> can be sent back to PUT attendance to undo it.</summary>
public record BulkChangeResponse(int Changed, List<AttendanceSnapshotRow> Previous, SessionDetail Session);

public record SummarySessionRow(int SessionId, DateOnly Date, bool IsSpecial, TotalsDto Totals);
public record DebtorRow(int PlayerId, string Name, int Owed, List<DateOnly> Dates);
public record SummaryResponse(
    SeasonDto Season, int SessionCount, double AverageHeadcount, TotalsDto Totals,
    List<SummarySessionRow> Sessions, List<DebtorRow> Debtors);

public record TableColumn(int SessionId, DateOnly Date);
public record TableCell(int SessionId, string Status, string? Method);
public record TableRow(int PlayerId, string Name, int Attended, int Owed, List<TableCell> Cells);
public record PlayerTableResponse(List<TableColumn> Columns, List<TableRow> Rows);

public record ImportPreviewRequest(string Text);
public record ImportPreviewRow(string FbName, string Kind, int? PlayerId, string? PlayerName, bool AlreadyIn);
public record ImportPreviewResponse(List<ImportPreviewRow> Rows, int Skipped);

/// <summary>One confirmed name: PlayerId null means "create a new player called FbName".</summary>
public record ImportRow(string FbName, int? PlayerId);
public record ImportRequest(List<ImportRow> Rows);
public record ImportResponse(int Added, int NewPlayers, SessionDetail Session);
