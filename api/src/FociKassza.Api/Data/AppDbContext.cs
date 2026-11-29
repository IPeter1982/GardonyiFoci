using FociKassza.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace FociKassza.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Season> Seasons => Set<Season>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<Attendance> Attendances => Set<Attendance>();
    public DbSet<AppUser> Users => Set<AppUser>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Player>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(120);
            e.HasIndex(x => x.Name).IsUnique();
        });

        b.Entity<Season>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(80);
        });

        b.Entity<Session>(e =>
        {
            e.Property(x => x.SpecialReason).HasMaxLength(200);
            e.HasIndex(x => new { x.SeasonId, x.Date });
        });

        b.Entity<Attendance>(e =>
        {
            e.HasIndex(x => new { x.SessionId, x.PlayerId }).IsUnique();
            e.Property(x => x.Method).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Note).HasMaxLength(500);
        });

        b.Entity<AppUser>(e =>
        {
            e.HasIndex(x => x.Auth0Sub).IsUnique();
            e.Property(x => x.Auth0Sub).HasMaxLength(200);
            e.Property(x => x.Role).HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.LinkStatus).HasConversion<string>().HasMaxLength(16);
            // One login per player.
            e.HasIndex(x => x.PlayerId).IsUnique().HasFilter("\"PlayerId\" IS NOT NULL");
        });
    }
}
