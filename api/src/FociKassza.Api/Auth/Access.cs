using FociKassza.Api.Data;
using FociKassza.Api.Domain;

namespace FociKassza.Api.Auth;

/// <summary>
/// Endpoint filters for the two access levels:
/// members (admins, or players whose login an admin approved) can read everything;
/// only admins can change data.
/// </summary>
public static class Access
{
    private const string Key = "FociKassza.AppUser";

    public static AppUser AppUser(this HttpContext http) =>
        http.Items[Key] as AppUser ?? throw new InvalidOperationException("Access filter did not run.");

    public static TBuilder RequireMember<TBuilder>(this TBuilder b) where TBuilder : IEndpointConventionBuilder =>
        b.AddEndpointFilter(async (ctx, next) =>
        {
            var user = await Resolve(ctx.HttpContext);
            return user.Role == UserRole.Admin || user.LinkStatus == LinkStatus.Approved
                ? await next(ctx)
                : Results.Problem("A fiókod még nincs jóváhagyva.", statusCode: StatusCodes.Status403Forbidden);
        });

    public static TBuilder RequireAdmin<TBuilder>(this TBuilder b) where TBuilder : IEndpointConventionBuilder =>
        b.AddEndpointFilter(async (ctx, next) =>
        {
            var user = await Resolve(ctx.HttpContext);
            return user.Role == UserRole.Admin
                ? await next(ctx)
                : Results.Problem("Ehhez szervezői jog kell.", statusCode: StatusCodes.Status403Forbidden);
        });

    private static async Task<AppUser> Resolve(HttpContext http)
    {
        if (http.Items[Key] is AppUser cached) return cached;
        var sp = http.RequestServices;
        var user = await CurrentUser.GetOrCreateAsync(http.User, sp.GetRequiredService<AppDbContext>(),
            sp.GetRequiredService<IConfiguration>(), http.RequestAborted);
        http.Items[Key] = user;
        return user;
    }
}
