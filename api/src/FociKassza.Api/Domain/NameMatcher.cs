using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace FociKassza.Api.Domain;

public enum MatchKind { Match, Fuzzy, New }

public record RosterEntry(int Id, string Name, IReadOnlyList<string> Aliases);

public record ParsedName(string FbName, string Key, MatchKind Kind, int? PlayerId, string? PlayerName);

public record ParseResult(List<ParsedName> Rows, int Skipped);

/// <summary>
/// Reads a list copied from a Facebook event ("Ott lesz" / "Going" section) and matches the names
/// to the roster. Ported from the design prototype and extended with saved aliases and middle names.
/// </summary>
public static partial class NameMatcher
{
    [GeneratedRegex(@"^(ott lesz|going|résztvevők|résztvesz|részt vesz)", RegexOptions.IgnoreCase)]
    private static partial Regex GoingHeader();

    [GeneratedRegex(@"^(érdekel|interested|meghívott|invited|nem megy|nem vesz részt|can't go|can’t go|not going|maybe)", RegexOptions.IgnoreCase)]
    private static partial Regex OtherHeader();

    [GeneratedRegex(@"(szervező|host|házigazda|admin)", RegexOptions.IgnoreCase)]
    private static partial Regex RoleLine();

    [GeneratedRegex(@"[^a-z\s-]")]
    private static partial Regex NonLetters();

    /// <summary>"Gergő Tóth" → ["gergo", "toth"].</summary>
    public static string[] Tokens(string text)
    {
        var decomposed = text.ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark) sb.Append(ch);
        return NonLetters().Replace(sb.ToString(), " ")
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
    }

    /// <summary>Order-insensitive key, so "Tóth Gergő" and "Gergő Tóth" are the same person.</summary>
    public static string Key(string name) => string.Join(' ', Tokens(name).Order(StringComparer.Ordinal));

    public static ParseResult Parse(string? text, IReadOnlyList<RosterEntry> roster)
    {
        var byKey = new Dictionary<string, RosterEntry>();
        foreach (var p in roster)
        {
            byKey.TryAdd(Key(p.Name), p);
            foreach (var a in p.Aliases) byKey.TryAdd(Key(a), p);
        }

        var rows = new List<ParsedName>();
        var seen = new HashSet<string>();
        var take = true;
        var skipped = 0;

        foreach (var raw in (text ?? "").Split('\n'))
        {
            var line = string.Join(' ', raw.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
            if (line.Length == 0) continue;
            if (GoingHeader().IsMatch(line)) { take = true; continue; }
            if (OtherHeader().IsMatch(line)) { take = false; continue; }
            if (line.Any(char.IsDigit) || RoleLine().IsMatch(line)) continue;

            var tokens = Tokens(line);
            if (tokens.Length < 2) continue;
            if (!take) { skipped++; continue; }

            var key = string.Join(' ', tokens.Order(StringComparer.Ordinal));
            if (!seen.Add(key)) continue;

            if (byKey.TryGetValue(key, out var exact))
                rows.Add(new ParsedName(line, key, MatchKind.Match, exact.Id, exact.Name));
            else if (FindFuzzy(tokens, roster) is { } fuzzy)
                rows.Add(new ParsedName(line, key, MatchKind.Fuzzy, fuzzy.Id, fuzzy.Name));
            else
                rows.Add(new ParsedName(line, key, MatchKind.New, null, null));
        }

        return new ParseResult(rows, skipped);
    }

    /// <summary>
    /// Likely the same person, but needs a human to confirm:
    /// one name part equal and the other sharing its first 3 letters ("Dani Nagy" ~ "Nagy Dániel"),
    /// or every typed part found in a longer roster name ("Ádám Gerbert" ~ "Ádám L Gerbert").
    /// </summary>
    private static RosterEntry? FindFuzzy(string[] tk, IReadOnlyList<RosterEntry> roster)
    {
        foreach (var p in roster)
        {
            foreach (var name in p.Aliases.Prepend(p.Name))
            {
                var q = Tokens(name);
                if (tk.Length == 2 && q.Length == 2)
                {
                    for (var x = 0; x < 2; x++)
                    for (var y = 0; y < 2; y++)
                    {
                        if (tk[x] != q[y]) continue;
                        string o1 = tk[1 - x], o2 = q[1 - y];
                        if (o1.Length >= 3 && o2.Length >= 3 && o1[..3] == o2[..3]) return p;
                    }
                }
                else if (q.Length > tk.Length && tk.All(t => t.Length >= 2 && q.Contains(t)))
                {
                    return p;
                }
            }
        }
        return null;
    }
}
