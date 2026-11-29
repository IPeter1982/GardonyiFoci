using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using FociKassza.Api.Endpoints;
using static FociKassza.Api.Endpoints.AdminEndpoints;
using static FociKassza.Api.Endpoints.MeEndpoints;

namespace FociKassza.Api.Tests;

public class AccountApiTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static async Task<T> Read<T>(HttpResponseMessage res)
    {
        Assert.True(res.IsSuccessStatusCode, $"{(int)res.StatusCode}: {await res.Content.ReadAsStringAsync()}");
        return (await res.Content.ReadFromJsonAsync<T>(Json))!;
    }

    [PostgresFact]
    public async Task Player_picks_name_admin_approves_and_promotes()
    {
        await using var f = new ApiFactory();
        var admin = f.Admin();
        await admin.GetAsync("/api/me");
        var anna = f.ClientFor("google-oauth2|anna", "anna@test.hu");
        var bob = f.ClientFor("facebook|bob", "bob@test.hu");

        var roster = await Read<List<PlayerDto>>(await anna.GetAsync("/api/players"));
        var target = roster.Single(p => p.Name == "Alex Tejfel");
        Assert.False(target.Taken);

        var me = await Read<MeDto>(await anna.PostAsJsonAsync("/api/me/link", new { playerId = target.Id }));
        Assert.Equal(("Pending", "Alex Tejfel"), (me.LinkStatus, me.PlayerName));
        Assert.Equal(HttpStatusCode.Forbidden, (await anna.GetAsync("/api/sessions")).StatusCode);

        // Someone else can't claim the same name, and sees it as taken.
        Assert.True((await Read<List<PlayerDto>>(await bob.GetAsync("/api/players"))).Single(p => p.Id == target.Id).Taken);
        Assert.Equal(HttpStatusCode.Conflict, (await bob.PostAsJsonAsync("/api/me/link", new { playerId = target.Id })).StatusCode);

        // Players can't use admin endpoints.
        Assert.Equal(HttpStatusCode.Forbidden, (await anna.GetAsync("/api/admin/users")).StatusCode);

        var users = await Read<List<UserDto>>(await admin.GetAsync("/api/admin/users"));
        var annaUser = users[0];
        Assert.Equal("anna@test.hu", annaUser.Email); // pending requests come first
        await Read<UserDto>(await admin.PostAsync($"/api/admin/users/{annaUser.Id}/approve", null));
        Assert.Equal(HttpStatusCode.OK, (await anna.GetAsync("/api/sessions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await anna.PostAsJsonAsync("/api/sessions", new { date = "2026-12-03" })).StatusCode);

        // Approved players can't relink themselves.
        Assert.Equal(HttpStatusCode.Conflict, (await anna.DeleteAsync("/api/me/link")).StatusCode);

        // Promote Anna; then the original admin can step down, but the last admin can't.
        await Read<UserDto>(await admin.PutAsJsonAsync($"/api/admin/users/{annaUser.Id}/role", new { role = "Admin" }, Json));
        Assert.Equal(HttpStatusCode.Created, (await anna.PostAsJsonAsync("/api/sessions", new { date = "2026-12-03" })).StatusCode);
        var adminUser = users.Single(u => u.Email == ApiFactory.AdminEmail);
        await Read<UserDto>(await anna.PutAsJsonAsync($"/api/admin/users/{adminUser.Id}/role", new { role = "Player" }, Json));
        Assert.Equal(HttpStatusCode.Conflict,
            (await anna.PutAsJsonAsync($"/api/admin/users/{annaUser.Id}/role", new { role = "Player" }, Json)).StatusCode);

        // Rejecting sends a login back to picking a name.
        await bob.PostAsJsonAsync("/api/me/link", new { playerId = roster.Single(p => p.Name == "Endre Haag").Id });
        var bobUser = (await Read<List<UserDto>>(await anna.GetAsync("/api/admin/users"))).Single(u => u.Email == "bob@test.hu");
        var after = await Read<UserDto>(await anna.PostAsync($"/api/admin/users/{bobUser.Id}/unlink", null));
        Assert.Equal(("None", (int?)null), (after.LinkStatus, after.PlayerId));
    }

    [PostgresFact]
    public async Task Admin_adds_renames_and_hides_players()
    {
        await using var f = new ApiFactory();
        var admin = f.Admin();

        var p = await Read<PlayerAdminDto>(await admin.PostAsJsonAsync("/api/admin/players", new { name = "  Kovács   Bence " }));
        Assert.Equal("Kovács Bence", p.Name);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostAsJsonAsync("/api/admin/players", new { name = "Bence Kovacs" })).StatusCode);

        p = await Read<PlayerAdminDto>(await admin.PutAsJsonAsync($"/api/admin/players/{p.Id}", new { name = "Kovács Bence Péter", isActive = true }));
        Assert.Contains("Kovács Bence", p.Aliases); // old name still matches in imports

        await Read<PlayerAdminDto>(await admin.PutAsJsonAsync($"/api/admin/players/{p.Id}", new { name = p.Name, isActive = false }));
        var visible = await Read<List<PlayerDto>>(await admin.GetAsync("/api/players"));
        Assert.DoesNotContain(visible, x => x.Id == p.Id);
        Assert.Equal(48, (await Read<List<PlayerAdminDto>>(await admin.GetAsync("/api/admin/players"))).Count);
    }
}
