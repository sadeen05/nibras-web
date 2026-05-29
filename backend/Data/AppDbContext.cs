using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Nibras.Api.Models;

namespace Nibras.Api.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<LandParcel> LandParcels => Set<LandParcel>();
    public DbSet<ContractData> Contracts => Set<ContractData>();
    public DbSet<GridCapacity> GridCapacities => Set<GridCapacity>();
    public DbSet<GlobalCriteria> GlobalCriteria => Set<GlobalCriteria>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<GridCapacity>().HasKey(g => g.RegionId);
        builder.Entity<GlobalCriteria>().HasKey(g => g.Key);
        builder.Entity<AuditLog>().HasKey(a => a.LogId);
    }
}
