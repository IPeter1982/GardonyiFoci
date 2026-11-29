using FociKassza.Api.Auth;
using FociKassza.Api.Data;
using FociKassza.Api.Endpoints;
using FociKassza.Api.Seed;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// Railway injects PORT; listen on it when present.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port)) builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(ConnectionStrings.Resolve(config)));

var auth0Domain = config["Auth0:Domain"];
var auth0Audience = config["Auth0:Audience"];
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.Authority = $"https://{auth0Domain}/";
        o.Audience = auth0Audience;
        o.MapInboundClaims = true;
    });
var devAuth = builder.Environment.IsDevelopment() && config.GetValue<bool>("Dev:FakeAuth");
if (devAuth)
{
    builder.Services.AddAuthentication(o =>
        {
            o.DefaultScheme = DevAuthHandler.Scheme;
            o.DefaultAuthenticateScheme = DevAuthHandler.Scheme;
            o.DefaultChallengeScheme = DevAuthHandler.Scheme;
        })
        .AddScheme<Microsoft.AspNetCore.Authentication.AuthenticationSchemeOptions, DevAuthHandler>(DevAuthHandler.Scheme, _ => { });
}
builder.Services.AddAuthorization();

var origins = (config["Cors:Origins"] ?? "http://localhost:5173")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddOpenApi();
builder.Services.AddSingleton(TimeProvider.System);
// Enums travel as strings ("Cash", "Revolut") in JSON.
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await Seeder.SeedAsync(db, app.Logger);
}

if (app.Environment.IsDevelopment()) app.MapOpenApi();
if (devAuth) app.Logger.LogWarning("Dev:FakeAuth is ON - anyone can sign in with an X-Dev-User header. Development only.");

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapMeEndpoints();
app.MapSessionEndpoints();
app.MapReportEndpoints();
app.MapImportEndpoints();
app.MapAdminEndpoints();

app.Run();

public partial class Program;
