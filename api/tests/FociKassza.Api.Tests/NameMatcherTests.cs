using FociKassza.Api.Domain;

namespace FociKassza.Api.Tests;

public class NameMatcherTests
{
    private static readonly List<RosterEntry> Roster =
    [
        new(1, "Kovács Bence", []),
        new(2, "Nagy Dániel", []),
        new(3, "Tóth Gergő", []),
        new(4, "Ádám L Gerbert", []),
        new(5, "Balazs Bocska", []),
        new(6, "Szabó Márton", ["Marci Szabo"]),
        new(7, "Oláh Dávid", []),
    ];

    // Shape of what you get when copying a Facebook event's guest list (from the design prototype).
    private const string Sample = """
        Ott lesz · 9
        Kovács Bence
        Szervező
        Gergő Tóth
        Dani Nagy
        Marci Szabó
        Balázs Bocska
        Ádám Gerbert
        Simon Ákos
        Kovács Bence

        Érdekel · 2
        Oláh Dávid
        Valaki Más
        """;

    private static ParseResult Run() => NameMatcher.Parse(Sample, Roster);

    [Fact]
    public void Exact_match_ignores_order_accents_and_case()
    {
        var rows = Run().Rows;
        Assert.Equal((MatchKind.Match, 1), rows.Single(r => r.FbName == "Kovács Bence") is var a ? (a.Kind, a.PlayerId!.Value) : default);
        Assert.Equal((MatchKind.Match, 3), rows.Single(r => r.FbName == "Gergő Tóth") is var b ? (b.Kind, b.PlayerId!.Value) : default);
        Assert.Equal((MatchKind.Match, 5), rows.Single(r => r.FbName == "Balázs Bocska") is var c ? (c.Kind, c.PlayerId!.Value) : default);
    }

    [Fact]
    public void Saved_alias_matches_exactly()
    {
        var r = Run().Rows.Single(r => r.FbName == "Marci Szabó");
        Assert.Equal(MatchKind.Match, r.Kind);
        Assert.Equal(6, r.PlayerId);
    }

    [Fact]
    public void Nickname_and_missing_middle_name_are_fuzzy()
    {
        var rows = Run().Rows;
        var dani = rows.Single(r => r.FbName == "Dani Nagy");
        Assert.Equal((MatchKind.Fuzzy, 2), (dani.Kind, dani.PlayerId!.Value));
        var adam = rows.Single(r => r.FbName == "Ádám Gerbert");
        Assert.Equal((MatchKind.Fuzzy, 4), (adam.Kind, adam.PlayerId!.Value));
    }

    [Fact]
    public void Unknown_name_is_new_and_other_sections_are_skipped()
    {
        var res = Run();
        Assert.Equal(MatchKind.New, res.Rows.Single(r => r.FbName == "Simon Ákos").Kind);
        Assert.DoesNotContain(res.Rows, r => r.FbName is "Oláh Dávid" or "Valaki Más" or "Szervező");
        Assert.Equal(2, res.Skipped);
        Assert.Single(res.Rows, r => r.FbName == "Kovács Bence"); // duplicates collapse
        Assert.Equal(7, res.Rows.Count);
    }

    [Fact]
    public void Plain_list_without_headers_is_all_taken()
    {
        var res = NameMatcher.Parse("Kovács Bence\r\nNagy Dániel\r\n", Roster);
        Assert.Equal(2, res.Rows.Count);
        Assert.All(res.Rows, r => Assert.Equal(MatchKind.Match, r.Kind));
    }
}
