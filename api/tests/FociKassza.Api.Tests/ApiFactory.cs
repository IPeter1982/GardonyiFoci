using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using FociKassza.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;

namespace FociKassza.Api.Tests;

/// <summary>Runs only when FOCIKASSZA_TEST_DB holds a Postgres connection string (a throwaway database is created per run).</summary>
public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(ApiFactory.EnvVar)))
            Skip = $"Set {ApiFactory.EnvVar} to run API integration tests.";
    }
}

public sealed class FixedTime(DateTimeOffset now) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => now;
}

/// <summary>Hosts the real API against a fresh Postgres database, with a header-based fake login.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string EnvVar = "FOCIKASSZA_TEST_DB";
    public const string AdminEmail = "admin@test.hu";
    public static readonly DateTimeOffset Now = new(2026, 11, 29, 12, 0, 0, TimeSpan.Zero);

    private readonly string _connectionString;

    public ApiFactory()
    {
        var csb = new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable(EnvVar))
        {
            Database = "fk_test_" + Guid.NewGuid().ToString("N")[..12],
        };
        _connectionString = csb.ConnectionString;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("DATABASE_URL", "");
        builder.UseSetting("ConnectionStrings:Default", _connectionString);
        builder.UseSetting("Auth0:Domain", "test.invalid");
        builder.UseSetting("Auth0:Audience", "https://api.test");
        builder.UseSetting("Admin:Emails", AdminEmail);

        builder.ConfigureTestServices(services =>
        {
            services.AddAuthentication().AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.Scheme, _ => { });
            services.PostConfigure<AuthenticationOptions>(o =>
            {
                o.DefaultScheme = TestAuthHandler.Scheme;
                o.DefaultAuthenticateScheme = TestAuthHandler.Scheme;
                o.DefaultChallengeScheme = TestAuthHandler.Scheme;
            });
            services.AddSingleton<TimeProvider>(new FixedTime(Now));
        });
    }

    /// <summary>A client signed in as the given Auth0 subject/email.</summary>
    public HttpClient ClientFor(string sub, string email)
    {
        var c = CreateClient();
        c.DefaultRequestHeaders.Add(TestAuthHandler.Header, $"{sub}|{email}");
        return c;
    }

    public HttpClient Admin() => ClientFor("google-oauth2|admin", AdminEmail);

    public async Task WithDb(Func<AppDbContext, Task> action)
    {
        using var scope = Services.CreateScope();
        await action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    public override async ValueTask DisposeAsync()
    {
        try { await WithDb(db => db.Database.EnsureDeletedAsync()); } catch { /* best effort */ }
        await base.DisposeAsync();
    }
}

public sealed class TestAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> o, ILoggerFactory l, UrlEncoder e)
    : AuthenticationHandler<AuthenticationSchemeOptions>(o, l, e)
{
    public const string Scheme = "Test";
    public const string Header = "X-Test-User";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(Header, out var value)) return Task.FromResult(AuthenticateResult.NoResult());
        var parts = value.ToString().Split('|', 3);
        var sub = parts[0] + "|" + parts[1];
        var email = parts.Length > 2 ? parts[2] : null;
        var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, sub) };
        if (email is not null) claims.Add(new Claim("https://focikassza.app/email", email));
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme));
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme)));
    }
}
