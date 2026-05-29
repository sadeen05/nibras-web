using Microsoft.AspNetCore.Identity;
using Nibras.Api.Models;

namespace Nibras.Api.Data;

public static class DataSeeder
{
    public static async Task SeedAsync(AppDbContext db, UserManager<ApplicationUser> userManager, RoleManager<IdentityRole> roleManager)
    {
        // Roles
        foreach (var role in new[] { "Admin", "Landowner", "Investor" })
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole(role));
        }

        // Demo users
        await CreateUser(userManager, "admin@nibras.jo", "Admin@123!", "Admin", "Ahmad Al-Rashid");
        await CreateUser(userManager, "landowner@nibras.jo", "Land@123!", "Landowner", "Khalil Ibrahim");
        await CreateUser(userManager, "investor@nibras.jo", "Invest@123!", "Investor", "Sara Al-Mansouri");

        // Grid Capacities (Jordan's 12 Governorates)
        if (!db.GridCapacities.Any())
        {
            db.GridCapacities.AddRange(
                new GridCapacity { RegionId = "maan", RegionName = "Ma'an", AvailableMw = 420, TotalMw = 500, Latitude = 30.19, Longitude = 35.73 },
                new GridCapacity { RegionId = "mafraq", RegionName = "Mafraq", AvailableMw = 180, TotalMw = 300, Latitude = 32.34, Longitude = 36.21 },
                new GridCapacity { RegionId = "aqaba", RegionName = "Aqaba", AvailableMw = 280, TotalMw = 400, Latitude = 29.53, Longitude = 35.00 },
                new GridCapacity { RegionId = "amman", RegionName = "Amman", AvailableMw = 80, TotalMw = 800, Latitude = 31.95, Longitude = 35.93 },
                new GridCapacity { RegionId = "zarqa", RegionName = "Zarqa", AvailableMw = 60, TotalMw = 400, Latitude = 32.07, Longitude = 36.09 },
                new GridCapacity { RegionId = "irbid", RegionName = "Irbid", AvailableMw = 120, TotalMw = 350, Latitude = 32.55, Longitude = 35.85 },
                new GridCapacity { RegionId = "balqa", RegionName = "Al-Balqa", AvailableMw = 200, TotalMw = 280, Latitude = 32.03, Longitude = 35.73 },
                new GridCapacity { RegionId = "karak", RegionName = "Karak", AvailableMw = 310, TotalMw = 380, Latitude = 31.18, Longitude = 35.70 },
                new GridCapacity { RegionId = "tafileh", RegionName = "Tafileh", AvailableMw = 250, TotalMw = 300, Latitude = 30.84, Longitude = 35.60 },
                new GridCapacity { RegionId = "madaba", RegionName = "Madaba", AvailableMw = 170, TotalMw = 220, Latitude = 31.71, Longitude = 35.79 },
                new GridCapacity { RegionId = "jarash", RegionName = "Jarash", AvailableMw = 90, TotalMw = 150, Latitude = 32.28, Longitude = 35.89 },
                new GridCapacity { RegionId = "ajloun", RegionName = "Ajloun", AvailableMw = 75, TotalMw = 120, Latitude = 32.33, Longitude = 35.75 }
            );
        }

        // Global Criteria
        if (!db.GlobalCriteria.Any())
        {
            db.GlobalCriteria.AddRange(
                new GlobalCriteria { Key = "Min_Area", Value = "10", Description = "Minimum land area in Donums" },
                new GlobalCriteria { Key = "Max_Slope", Value = "8", Description = "Maximum slope percentage (%)" },
                new GlobalCriteria { Key = "Max_Distance_Grid", Value = "15", Description = "Maximum distance to nearest grid line (km)" },
                new GlobalCriteria { Key = "Min_Irradiance", Value = "5.0", Description = "Minimum average solar irradiance (kWh/m²/day)" },
                new GlobalCriteria { Key = "Max_Elevation", Value = "1200", Description = "Maximum elevation above sea level (meters)" }
            );
        }

        // Sample Land Parcels
        if (!db.LandParcels.Any())
        {
            db.LandParcels.AddRange(
                new LandParcel { OwnerId = "seed", OwnerName = "Khalil Ibrahim", PlotNumber = "402/A/Ma'an", RegionId = "maan", RegionName = "Ma'an", Latitude = 30.1, Longitude = 35.6, AreaDonums = 45, SlopePercent = 2.1, DistanceToGridKm = 3.2, AvgSolarIrradiance = 6.8, ElevationM = 980, FeasibilityScore = 92, FeasibilityGrade = "High-Performance", Status = ParcelStatus.Approved, DeedVerified = true },
                new LandParcel { OwnerId = "seed", OwnerName = "Omar Nasser", PlotNumber = "129/C/Aqaba", RegionId = "aqaba", RegionName = "Aqaba", Latitude = 29.4, Longitude = 34.9, AreaDonums = 28, SlopePercent = 3.5, DistanceToGridKm = 7.1, AvgSolarIrradiance = 6.5, ElevationM = 120, FeasibilityScore = 85, FeasibilityGrade = "High-Performance", Status = ParcelStatus.Approved, DeedVerified = true },
                new LandParcel { OwnerId = "seed", OwnerName = "Layla Haddad", PlotNumber = "55/B/Mafraq", RegionId = "mafraq", RegionName = "Mafraq", Latitude = 32.2, Longitude = 36.1, AreaDonums = 15, SlopePercent = 5.8, DistanceToGridKm = 11.0, AvgSolarIrradiance = 5.9, ElevationM = 630, FeasibilityScore = 71, FeasibilityGrade = "Standard", Status = ParcelStatus.Approved, DeedVerified = true },
                new LandParcel { OwnerId = "seed", OwnerName = "Rami Saleh", PlotNumber = "214/D/Karak", RegionId = "karak", RegionName = "Karak", Latitude = 31.1, Longitude = 35.6, AreaDonums = 60, SlopePercent = 1.5, DistanceToGridKm = 4.8, AvgSolarIrradiance = 6.2, ElevationM = 870, FeasibilityScore = 89, FeasibilityGrade = "High-Performance", Status = ParcelStatus.Pending, DeedVerified = false },
                new LandParcel { OwnerId = "seed", OwnerName = "Nadia Farouk", PlotNumber = "88/Z/Tafileh", RegionId = "tafileh", RegionName = "Tafileh", Latitude = 30.8, Longitude = 35.5, AreaDonums = 8, SlopePercent = 9.2, DistanceToGridKm = 18.5, AvgSolarIrradiance = 4.8, ElevationM = 1100, FeasibilityScore = 38, FeasibilityGrade = "Low-Viability", Status = ParcelStatus.Rejected, RejectionReason = "Distance to grid exceeds allowable threshold for small parcels.", DeedVerified = false }
            );
        }

        await db.SaveChangesAsync();
    }

    private static async Task CreateUser(UserManager<ApplicationUser> um, string email, string password, string role, string name)
    {
        if (await um.FindByEmailAsync(email) == null)
        {
            var user = new ApplicationUser { UserName = email, Email = email, FullName = name, Role = role, EmailConfirmed = true };
            var result = await um.CreateAsync(user, password);
            if (result.Succeeded) await um.AddToRoleAsync(user, role);
        }
    }
}
