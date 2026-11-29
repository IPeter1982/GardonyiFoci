namespace FociKassza.Api.Domain;

public static class Clock
{
    private static readonly TimeZoneInfo Budapest = TimeZoneInfo.FindSystemTimeZoneById("Europe/Budapest");

    /// <summary>Today's date for the group (Budapest). Sessions on or before today count as played.</summary>
    public static DateOnly Today(TimeProvider time) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time.GetUtcNow(), Budapest).DateTime);
}
