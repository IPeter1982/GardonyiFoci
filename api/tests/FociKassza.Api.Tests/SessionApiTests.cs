using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using FociKassza.Api.Domain;
using FociKassza.Api.Endpoints;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Tests;

public class SessionApiTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static async Task<T> Read<T>(HttpResponseMessage res)
    {
        Assert.True(res.IsSuccessStatusCode, $"{(int)res.StatusCode}: {await res.Content.ReadAsStringAsync()}");
        return (await res.Content.ReadFromJsonAsync<T>(Json))!;
    }

    [PostgresFact]
    public async Task Access_levels_are_enforced()
    {
        await using var f = new ApiFactory();

        Assert.Equal(HttpStatusCode.Unauthorized, (await f.CreateClient().GetAsync("/api/sessions")).StatusCode);

        var newcomer = f.ClientFor("facebook|1", "new@test.hu");
        Assert.Equal(HttpStatusCode.OK, (await newcomer.GetAsync("/api/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await newcomer.GetAsync("/api/sessions")).StatusCode);

        await f.WithDb(async db =>
        {
            var u = await db.Users.SingleAsync(x => x.Auth0Sub == "facebook|1");
            u.LinkStatus = LinkStatus.Approved;
            await db.SaveChangesAsync();
        });
        Assert.Equal(HttpStatusCode.OK, (await newcomer.GetAsync("/api/sessions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await newcomer.PostAsJsonAsync("/api/sessions", new { date = "2026-11-26" })).StatusCode);
    }

    [PostgresFact]
    public async Task Organizer_flow_matches_prototype_rules()
    {
        await using var f = new ApiFactory();
        var admin = f.Admin();

        var season = await Read<SeasonDto>(await admin.GetAsync("/api/season"));
        Assert.Equal(1500, season.BaseFee);
        season = await Read<SeasonDto>(await admin.PutAsJsonAsync("/api/season", new { name = "2026 ősz", baseFee = 2000 }));
        Assert.Equal(2000, season.BaseFee);

        var players = await Read<List<MeEndpoints.PlayerDto>>(await admin.GetAsync("/api/players"));
        Assert.Equal(47, players.Count);
        var (p1, p2, p3) = (players[0].Id, players[1].Id, players[2].Id);

        // Played session (today is 2026-11-29 in tests) and a future one.
        var s = await Read<SessionDetail>(await admin.PostAsJsonAsync("/api/sessions", new { date = "2026-11-26" }));
        Assert.Equal(new TimeOnly(19, 0), s.StartTime);
        Assert.True(s.Played);
        var future = await Read<SessionDetail>(await admin.PostAsJsonAsync("/api/sessions", new { date = "2026-12-03" }));
        Assert.False(future.Played);

        s = await Read<SessionDetail>(await admin.PostAsJsonAsync($"/api/sessions/{s.Id}/attendance", new { playerIds = new[] { p1, p2, p3 } }));
        Assert.Equal(3, s.Totals.Headcount);
        Assert.Equal(6000, s.Totals.Expected);

        await Read<SessionDetail>(await admin.PutAsJsonAsync($"/api/sessions/{s.Id}/attendance/{p1}", new { paidAmount = 2000, method = "Revolut" }));
        s = await Read<SessionDetail>(await admin.PutAsJsonAsync($"/api/sessions/{s.Id}/attendance/{p2}", new { customFee = 0, note = "kapus" }));
        Assert.Equal("Free", s.Attendance.Single(r => r.PlayerId == p2).Status);
        Assert.Equal(1, s.Totals.DueCount);

        // "Mind készpénz" then undo.
        var bulk = await Read<BulkChangeResponse>(await admin.PostAsync($"/api/sessions/{s.Id}/mark-all-paid", null));
        Assert.Equal(1, bulk.Changed);
        Assert.Equal("Cash", bulk.Session.Attendance.Single(r => r.PlayerId == p3).Method);
        Assert.True(bulk.Session.Totals.Settled);
        s = await Read<SessionDetail>(await admin.PutAsJsonAsync($"/api/sessions/{s.Id}/attendance", new { rows = bulk.Previous }, Json));
        Assert.Equal("Unpaid", s.Attendance.Single(r => r.PlayerId == p3).Status);
        Assert.Equal("kapus", s.Attendance.Single(r => r.PlayerId == p2).Note);

        // Special session fee raises everyone's expected amount except custom fees.
        s = await Read<SessionDetail>(await admin.PutAsJsonAsync($"/api/sessions/{s.Id}",
            new { date = "2026-11-26", startTime = "19:00", endTime = "20:30", feeOverride = 2500, specialReason = "teremfoci" }));
        Assert.True(s.IsSpecial);
        Assert.Equal(5000, s.Totals.Expected);

        // Future session attendance must not create debt yet.
        await admin.PostAsJsonAsync($"/api/sessions/{future.Id}/attendance", new { playerIds = new[] { p1 } });

        var sum = await Read<SummaryResponse>(await admin.GetAsync("/api/summary"));
        Assert.Equal(1, sum.SessionCount);
        Assert.Equal(2000, sum.Totals.Paid);
        Assert.Equal(2000, sum.Totals.Revolut);
        // p1 paid 2000 before the fee went up to 2500, so p1 now owes 500.
        Assert.Equal([(p3, 2500), (p1, 500)], sum.Debtors.Select(d => (d.PlayerId, d.Owed)).ToList());
        Assert.Equal([new DateOnly(2026, 11, 26)], sum.Debtors[0].Dates);

        var table = await Read<PlayerTableResponse>(await admin.GetAsync("/api/players/table"));
        Assert.Single(table.Columns);
        Assert.Equal(47, table.Rows.Count);
        Assert.Equal(p3, table.Rows[0].PlayerId);
        Assert.Equal("Absent", table.Rows.Single(r => r.PlayerId == players[10].Id).Cells[0].Status);

        // Changing the base fee only touches future sessions; played ones keep theirs.
        await Read<SeasonDto>(await admin.PutAsJsonAsync("/api/season", new { name = "2026 ősz", baseFee = 3000 }));
        var later = await Read<SessionDetail>(await admin.GetAsync($"/api/sessions/{future.Id}"));
        Assert.Equal(3000, later.Fee);
        var played = await Read<SessionDetail>(await admin.GetAsync($"/api/sessions/{s.Id}"));
        Assert.Equal(2000, played.BaseFee);
        Assert.Equal(2500, played.Fee);   // its special fee is untouched too

        // Sessions with payments can't be deleted; empty ones can.
        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/sessions/{s.Id}")).StatusCode);
        await admin.DeleteAsync($"/api/sessions/{future.Id}/attendance/{p1}");
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/sessions/{future.Id}")).StatusCode);
    }
}
