using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Seed;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace FociKassza.Api.Tests;

public class ConnectionStringTests
{
    [Fact]
    public void Converts_railway_database_url()
    {
        var cs = new NpgsqlConnectionStringBuilder(
            ConnectionStrings.FromUrl("postgresql://postgres:p%40ss@db.railway.internal:5432/railway"));

        Assert.Equal("db.railway.internal", cs.Host);
        Assert.Equal(5432, cs.Port);
        Assert.Equal("railway", cs.Database);
        Assert.Equal("postgres", cs.Username);
        Assert.Equal("p@ss", cs.Password);
    }
}

public class RosterTests
{
    [Fact]
    public void Parses_lines_trims_and_dedupes()
    {
        var names = Seeder.ParseRoster("Ádám L Gerbert\r\n  Alex   Tejfel \n\nalex tejfel\nBali Dominik");
        Assert.Equal(["Ádám L Gerbert", "Alex Tejfel", "Bali Dominik"], names);
    }

    [Fact]
    public void Bundled_roster_has_all_members()
    {
        var names = Seeder.ReadRoster();
        Assert.Equal(47, names.Count);
        Assert.Contains("Csongor Ágnes Kiss Bózsó", names);
    }
}

public class BootstrapAdminTests
{
    private static IConfiguration Config(string emails, string subs = "") =>
        new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Admin:Emails"] = emails,
            ["Admin:Subs"] = subs,
        }).Build();

    [Fact]
    public void Matches_email_case_insensitively()
    {
        Assert.True(CurrentUser.IsBootstrapAdmin(Config("a@x.hu, Peter@Example.com"), "google-oauth2|1", "peter@example.com"));
    }

    [Fact]
    public void Matches_subject()
    {
        Assert.True(CurrentUser.IsBootstrapAdmin(Config("", "facebook|42"), "facebook|42", null));
    }

    [Fact]
    public void Others_are_not_admin()
    {
        Assert.False(CurrentUser.IsBootstrapAdmin(Config("a@x.hu"), "google-oauth2|1", "b@x.hu"));
    }
}
