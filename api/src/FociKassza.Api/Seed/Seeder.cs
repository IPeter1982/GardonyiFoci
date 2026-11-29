using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Seed;

public static class Seeder
{
    public const int DefaultBaseFee = 1500;

    /// <summary>Loads the roster (Tagok.txt) and a current season the first time the database is empty.</summary>
    public static async Task SeedAsync(AppDbContext db, ILogger logger, CancellationToken ct = default)
    {
        if (!await db.Seasons.AnyAsync(ct))
        {
            db.Seasons.Add(new Season { Name = "2026 ősz", BaseFee = DefaultBaseFee, IsCurrent = true });
            logger.LogInformation("Seeded default season");
        }

        if (!await db.Players.AnyAsync(ct))
        {
            var names = ReadRoster();
            db.Players.AddRange(names.Select(n => new Player { Name = n }));
            logger.LogInformation("Seeded {Count} players from Tagok.txt", names.Count);
        }

        await db.SaveChangesAsync(ct);
    }

    public static List<string> ReadRoster()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "Seed", "Tagok.txt");
        if (!File.Exists(path)) return [];
        return ParseRoster(File.ReadAllText(path));
    }

    public static List<string> ParseRoster(string text) =>
        text.Split('\n')
            .Select(l => string.Join(' ', l.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)))
            .Where(l => l.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
}
