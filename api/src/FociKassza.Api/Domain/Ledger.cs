namespace FociKassza.Api.Domain;

public enum PayStatus { Free, Paid, Partial, Unpaid }

/// <summary>One player's line on one session, reduced to what the money rules need.</summary>
public readonly record struct Line(int PlayerId, int? PaidAmount, PaymentMethod? Method, int? CustomFee);

public record SessionTotals(
    int Expected, int Paid, int PaidCount, int DueCount, int Headcount,
    int Cash, int Revolut, int CashCount, int RevolutCount)
{
    public int Diff => Paid - Expected;
    public bool Settled => DueCount == 0 && Diff >= 0;
}

/// <summary>
/// The money rules from the design prototype (Main.dc.html), kept free of EF so they can be unit tested.
/// </summary>
public static class Ledger
{
    public static int SessionFee(int baseFee, int? feeOverride) => feeOverride ?? baseFee;

    public static int Expected(Line l, int sessionFee) => l.CustomFee ?? sessionFee;

    public static PayStatus Status(Line l, int sessionFee)
    {
        var e = Expected(l, sessionFee);
        var p = l.PaidAmount ?? 0;
        if (e == 0 && p == 0) return PayStatus.Free;
        if (p >= e) return PayStatus.Paid;
        return p > 0 ? PayStatus.Partial : PayStatus.Unpaid;
    }

    public static bool IsSettled(PayStatus s) => s is PayStatus.Paid or PayStatus.Free;

    public static int Owed(Line l, int sessionFee) => Math.Max(0, Expected(l, sessionFee) - (l.PaidAmount ?? 0));

    public static SessionTotals Totals(IEnumerable<Line> lines, int sessionFee)
    {
        int exp = 0, paid = 0, paidN = 0, dueN = 0, n = 0, cash = 0, rev = 0, cashN = 0, revN = 0;
        foreach (var l in lines)
        {
            n++;
            var amt = l.PaidAmount ?? 0;
            exp += Expected(l, sessionFee);
            paid += amt;
            if (IsSettled(Status(l, sessionFee))) paidN++; else dueN++;
            if (amt > 0 && l.Method == PaymentMethod.Revolut) { rev += amt; revN++; }
            else if (amt > 0 && l.Method == PaymentMethod.Cash) { cash += amt; cashN++; }
        }
        return new SessionTotals(exp, paid, paidN, dueN, n, cash, rev, cashN, revN);
    }

    /// <summary>
    /// "Mind készpénz": everyone who has not fully paid is marked as paid their expected amount.
    /// A player who already chose a method keeps it; otherwise cash.
    /// </summary>
    public static Line MarkPaid(Line l, int sessionFee)
    {
        var e = Expected(l, sessionFee);
        if ((l.PaidAmount ?? 0) >= e) return l;
        return l with { PaidAmount = e, Method = l.Method ?? PaymentMethod.Cash };
    }

    /// <summary>Normalizes a payment: no amount means no method; an amount without a method means cash.</summary>
    public static (int? Paid, PaymentMethod? Method) NormalizePayment(int? paid, PaymentMethod? method)
    {
        if (paid is null or 0) return (paid, null);
        return (paid, method ?? PaymentMethod.Cash);
    }
}
