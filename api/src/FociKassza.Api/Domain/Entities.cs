namespace FociKassza.Api.Domain;

public enum PaymentMethod { Cash, Revolut }

public enum UserRole { Player, Admin }

/// <summary>Whether an app login is linked to a player on the roster.</summary>
public enum LinkStatus { None, Pending, Approved }

public class Player
{
    public int Id { get; set; }
    public required string Name { get; set; }
    /// <summary>Alternative spellings seen in Facebook event lists, used by the name matcher.</summary>
    public List<string> Aliases { get; set; } = [];
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<Attendance> Attendances { get; set; } = [];
}

public class Season
{
    public int Id { get; set; }
    public required string Name { get; set; }
    /// <summary>Default fee per session in HUF; editable by admins.</summary>
    public int BaseFee { get; set; }
    public bool IsCurrent { get; set; }

    public List<Session> Sessions { get; set; } = [];
}

public class Session
{
    public int Id { get; set; }
    public int SeasonId { get; set; }
    public Season Season { get; set; } = null!;
    public DateOnly Date { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    /// <summary>
    /// The season base fee captured when the session was created (and refreshed while it is still upcoming),
    /// so changing the base fee never rewrites sessions that were already played.
    /// </summary>
    public int BaseFee { get; set; }
    /// <summary>Overrides the season base fee for this session (a "special" session) when set.</summary>
    public int? FeeOverride { get; set; }
    public string SpecialReason { get; set; } = "";

    public List<Attendance> Attendances { get; set; } = [];
}

public class Attendance
{
    public int Id { get; set; }
    public int SessionId { get; set; }
    public Session Session { get; set; } = null!;
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;
    /// <summary>Amount paid in HUF; null means not paid.</summary>
    public int? PaidAmount { get; set; }
    public PaymentMethod? Method { get; set; }
    /// <summary>Per-player fee for this session (half price, free); null means the session fee.</summary>
    public int? CustomFee { get; set; }
    public string Note { get; set; } = "";
}

public class AppUser
{
    public int Id { get; set; }
    /// <summary>Auth0 subject, e.g. "google-oauth2|123" or "facebook|456".</summary>
    public required string Auth0Sub { get; set; }
    public string? Email { get; set; }
    public string? DisplayName { get; set; }
    public UserRole Role { get; set; } = UserRole.Player;
    public int? PlayerId { get; set; }
    public Player? Player { get; set; }
    public LinkStatus LinkStatus { get; set; } = LinkStatus.None;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset LastSeenAt { get; set; } = DateTimeOffset.UtcNow;
}
