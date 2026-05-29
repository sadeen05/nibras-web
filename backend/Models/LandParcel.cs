namespace Nibras.Api.Models;

public class LandParcel
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OwnerId { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public string SupervisorId { get; set; } = string.Empty;
    public string InvestorId { get; set; } = string.Empty;
    public string PlotNumber { get; set; } = string.Empty;
    public string RegionId { get; set; } = string.Empty;
    public string RegionName { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double AreaDonums { get; set; }
    public double SlopePercent { get; set; }
    public double DistanceToGridKm { get; set; }
    public double AvgSolarIrradiance { get; set; } // kWh/m²/day
    public double ElevationM { get; set; }
    public double FeasibilityScore { get; set; }
    public string FeasibilityGrade { get; set; } = "Unscored";
    public ParcelStatus Status { get; set; } = ParcelStatus.Pending;
    public string RejectionReason { get; set; } = string.Empty;
    public bool DeedVerified { get; set; } = false;
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}

public enum ParcelStatus
{
    Pending,
    Approved,
    Rejected,
    Reserved,
    Contracting
}
