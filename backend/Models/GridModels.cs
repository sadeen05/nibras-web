namespace Nibras.Api.Models;

public class GridCapacity
{
    public string RegionId { get; set; } = string.Empty;
    public string RegionName { get; set; } = string.Empty;
    public double AvailableMw { get; set; }
    public double TotalMw { get; set; }
    public bool IsActive { get; set; } = true;
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    public double UtilizationPercent => TotalMw > 0 ? ((TotalMw - AvailableMw) / TotalMw) * 100 : 0;
    public string Status => AvailableMw / TotalMw > 0.6 ? "Green" : AvailableMw / TotalMw > 0.3 ? "Amber" : "Red";
}

public class GlobalCriteria
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string LastUpdatedBy { get; set; } = "System";
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class AuditLog
{
    public Guid LogId { get; set; } = Guid.NewGuid();
    public string AdminId { get; set; } = string.Empty;
    public string AdminName { get; set; } = string.Empty;
    public string ActionType { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string PreviousValue { get; set; } = string.Empty;
    public string NewValue { get; set; } = string.Empty;
    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;
}
