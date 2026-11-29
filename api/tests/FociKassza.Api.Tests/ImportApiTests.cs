using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using FociKassza.Api.Endpoints;

namespace FociKassza.Api.Tests;

public class ImportApiTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static async Task<T> Read<T>(HttpResponseMessage res)
    {
        Assert.True(res.IsSuccessStatusCode, $"{(int)res.StatusCode}: {await res.Content.ReadAsStringAsync()}");
        return (await res.Content.ReadFromJsonAsync<T>(Json))!;
    }

    [PostgresFact]
    public async Task Facebook_list_import_matches_creates_and_learns_aliases()
    {
        await using var f = new ApiFactory();
        var admin = f.Admin();
        var s = await Read<SessionDetail>(await admin.PostAsJsonAsync("/api/sessions", new { date = "2026-12-03" }));
        var roster = await Read<List<MeEndpoints.PlayerDto>>(await admin.GetAsync("/api/players"));
        var bali = roster.Single(p => p.Name == "Bali Dominik").Id;
        await admin.PostAsJsonAsync($"/api/sessions/{s.Id}/attendance", new { playerIds = new[] { bali } });

        // Tagok.txt has "Ádám L Gerbert" and "Bali Dominik".
        const string text = "Ott lesz · 4\nDominik Bali\nÁdám Gerbert\nÚj Ember\nSzervező\n\nÉrdekel · 1\nAlex Tejfel";
        var preview = await Read<ImportPreviewResponse>(await admin.PostAsJsonAsync($"/api/sessions/{s.Id}/import/preview", new { text }));
        Assert.Equal(1, preview.Skipped);
        Assert.Equal(["Match", "Fuzzy", "New"], preview.Rows.Select(r => r.Kind).ToList());
        Assert.True(preview.Rows[0].AlreadyIn);
        var gerbert = preview.Rows[1].PlayerId!.Value;

        var res = await Read<ImportResponse>(await admin.PostAsJsonAsync($"/api/sessions/{s.Id}/import", new
        {
            rows = new object[]
            {
                new { fbName = "Dominik Bali", playerId = bali },          // already in: no duplicate
                new { fbName = "Ádám Gerbert", playerId = gerbert },       // confirmed fuzzy → alias saved
                new { fbName = "Új Ember", playerId = (int?)null },        // new player
                new { fbName = "Új  Ember", playerId = (int?)null },       // same new name twice: once
            },
        }));
        Assert.Equal(2, res.Added);
        Assert.Equal(1, res.NewPlayers);
        Assert.Equal(3, res.Session.Totals.Headcount);
        Assert.Contains(res.Session.Attendance, a => a.Name == "Új Ember");

        // Next time the confirmed spelling matches exactly.
        var again = await Read<ImportPreviewResponse>(await admin.PostAsJsonAsync($"/api/sessions/{s.Id}/import/preview", new { text = "Ádám Gerbert\nÚj Ember" }));
        Assert.All(again.Rows, r => Assert.Equal("Match", r.Kind));
        Assert.All(again.Rows, r => Assert.True(r.AlreadyIn));
    }
}
