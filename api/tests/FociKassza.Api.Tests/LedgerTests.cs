using FociKassza.Api.Domain;

namespace FociKassza.Api.Tests;

public class LedgerTests
{
    private const int Fee = 1500;
    private static Line L(int? paid, PaymentMethod? m = null, int? custom = null, int pid = 1) => new(pid, paid, m, custom);

    [Fact]
    public void Session_fee_uses_override_when_set()
    {
        Assert.Equal(1500, Ledger.SessionFee(1500, null));
        Assert.Equal(2500, Ledger.SessionFee(1500, 2500));
    }

    [Theory]
    [InlineData(null, null, PayStatus.Unpaid)]
    [InlineData(1500, null, PayStatus.Paid)]
    [InlineData(2000, null, PayStatus.Paid)]      // overpaid still counts as paid
    [InlineData(700, null, PayStatus.Partial)]
    [InlineData(750, 750, PayStatus.Paid)]        // half price, paid
    [InlineData(null, 0, PayStatus.Free)]         // free on this session
    [InlineData(null, 750, PayStatus.Unpaid)]
    public void Status_follows_prototype_rules(int? paid, int? custom, PayStatus expected) =>
        Assert.Equal(expected, Ledger.Status(L(paid, PaymentMethod.Cash, custom), Fee));

    [Fact]
    public void Owed_is_never_negative()
    {
        Assert.Equal(1500, Ledger.Owed(L(null), Fee));
        Assert.Equal(800, Ledger.Owed(L(700), Fee));
        Assert.Equal(0, Ledger.Owed(L(3000), Fee));
        Assert.Equal(0, Ledger.Owed(L(null, custom: 0), Fee));
    }

    [Fact]
    public void Totals_split_by_method_and_count_free_as_settled()
    {
        var t = Ledger.Totals(
        [
            L(1500, PaymentMethod.Cash, pid: 1),
            L(1500, PaymentMethod.Revolut, pid: 2),
            L(700, PaymentMethod.Cash, pid: 3),
            L(null, pid: 4),
            L(null, custom: 0, pid: 5),
        ], Fee);

        Assert.Equal(1500 * 4, t.Expected);
        Assert.Equal(3700, t.Paid);
        Assert.Equal(-2300, t.Diff);
        Assert.Equal(3, t.PaidCount);   // two paid + one free
        Assert.Equal(2, t.DueCount);    // partial + unpaid
        Assert.Equal(5, t.Headcount);
        Assert.Equal(2200, t.Cash);
        Assert.Equal(1500, t.Revolut);
        Assert.Equal(2, t.CashCount);
        Assert.Equal(1, t.RevolutCount);
        Assert.False(t.Settled);
    }

    [Fact]
    public void Mark_paid_fills_expected_and_keeps_chosen_method()
    {
        Assert.Equal(L(1500, PaymentMethod.Cash), Ledger.MarkPaid(L(null), Fee));
        Assert.Equal(L(1500, PaymentMethod.Revolut), Ledger.MarkPaid(L(700, PaymentMethod.Revolut), Fee));
        Assert.Equal(L(750, PaymentMethod.Cash, 750), Ledger.MarkPaid(L(null, custom: 750), Fee));
        var paid = L(1500, PaymentMethod.Revolut);
        Assert.Equal(paid, Ledger.MarkPaid(paid, Fee));
    }

    [Fact]
    public void Normalize_payment_clears_or_defaults_method()
    {
        Assert.Equal((null, null), Ledger.NormalizePayment(null, PaymentMethod.Revolut));
        Assert.Equal((0, null), Ledger.NormalizePayment(0, PaymentMethod.Cash));
        Assert.Equal((1500, PaymentMethod.Cash), Ledger.NormalizePayment(1500, null));
        Assert.Equal((1500, PaymentMethod.Revolut), Ledger.NormalizePayment(1500, PaymentMethod.Revolut));
    }
}
