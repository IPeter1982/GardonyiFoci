using Npgsql;

namespace FociKassza.Api.Data;

public static class ConnectionStrings
{
    /// <summary>
    /// Railway exposes Postgres as DATABASE_URL (postgresql://user:pass@host:port/db).
    /// Falls back to ConnectionStrings:Default for local development.
    /// </summary>
    public static string Resolve(IConfiguration config)
    {
        var url = config["DATABASE_URL"];
        if (!string.IsNullOrWhiteSpace(url)) return FromUrl(url);
        return config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("Set DATABASE_URL or ConnectionStrings:Default.");
    }

    public static string FromUrl(string url)
    {
        var uri = new Uri(url);
        var userInfo = uri.UserInfo.Split(':', 2);
        var csb = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = uri.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
        };
        return csb.ConnectionString;
    }
}
