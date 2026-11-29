using System.Security.Claims;
using FociKassza.Api.Data;
using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Auth;

public static class CurrentUser
{
    /// <summary>
    /// Finds or creates the AppUser for the signed-in Auth0 subject.
    /// Addresses listed in Admin:Emails (or subjects in Admin:Subs) become admins on first sight,
    /// so the first organizer can bootstrap the app.
    /// </summary>
    public static async Task<AppUser> GetOrCreateAsync(ClaimsPrincipal principal, AppDbContext db, IConfiguration config, CancellationToken ct)
    {
        var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub")
            ?? throw new UnauthorizedAccessException("Token has no subject.");
        var ns = config["Auth0:ClaimsNamespace"] ?? "https://focikassza.app/";
        var email = principal.FindFirstValue(ns + "email") ?? principal.FindFirstValue(ClaimTypes.Email);
        var name = principal.FindFirstValue(ns + "name") ?? principal.FindFirstValue("name");

        var user = await db.Users.Include(u => u.Player).SingleOrDefaultAsync(u => u.Auth0Sub == sub, ct);
        if (user is null)
        {
            user = new AppUser { Auth0Sub = sub };
            db.Users.Add(user);
        }

        user.Email = email ?? user.Email;
        user.DisplayName = name ?? user.DisplayName;
        user.LastSeenAt = DateTimeOffset.UtcNow;
        if (IsBootstrapAdmin(config, sub, user.Email)) user.Role = UserRole.Admin;

        await db.SaveChangesAsync(ct);
        return user;
    }

    public static bool IsBootstrapAdmin(IConfiguration config, string sub, string? email)
    {
        static IEnumerable<string> List(string? v) =>
            (v ?? "").Split([',', ';', ' '], StringSplitOptions.RemoveEmptyEntries);

        return List(config["Admin:Subs"]).Contains(sub, StringComparer.Ordinal)
            || (email is not null && List(config["Admin:Emails"]).Contains(email, StringComparer.OrdinalIgnoreCase));
    }
}
