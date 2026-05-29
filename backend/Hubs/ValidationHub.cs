using Microsoft.AspNetCore.SignalR;
using Nibras.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Nibras.Api.Hubs;

public class ValidationRequest
{
    public string Region { get; set; } = string.Empty;
    public double Area { get; set; }
    public double Slope { get; set; }
    public double DistanceToGrid { get; set; }
    public double Irradiance { get; set; }
    public double Elevation { get; set; }
}

public class ValidationResult
{
    public string Field { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty; // "valid" | "invalid"
    public string Message { get; set; } = string.Empty;
}

public class ValidationHub : Hub
{
    private readonly AppDbContext _db;

    public ValidationHub(AppDbContext db) => _db = db;

    public async Task ValidateLandInput(string field, double value, string region)
    {
        var criteria = await _db.GlobalCriteria.ToListAsync();
        var result = new ValidationResult { Field = field };

        result = field switch
        {
            "area" => Validate(value, "Min_Area", criteria, field, "Land area too small for utility-scale solar. Minimum is {0} Donums.", false),
            "slope" => Validate(value, "Max_Slope", criteria, field, "Slope too steep for efficient panel installation. Maximum is {0}%.", true),
            "distanceToGrid" => Validate(value, "Max_Distance_Grid", criteria, field, "Too far from the grid. Maximum allowed distance is {0} km.", true),
            "irradiance" => Validate(value, "Min_Irradiance", criteria, field, "Solar irradiance too low for viable yield. Minimum is {0} kWh/m²/day.", false),
            "elevation" => Validate(value, "Max_Elevation", criteria, field, "Elevation too high for standard panel mounting. Maximum is {0} meters.", true),
            _ => new ValidationResult { Field = field, Status = "valid", Message = "" }
        };

        await Clients.Caller.SendAsync("ReceiveValidationResult", result);

        // Broadcast if Admin changed criteria — re-validate all connected clients
        await Clients.Others.SendAsync("CriteriaUpdated");
    }

    public async Task ValidateStringInput(string field, string value)
    {
        var result = new ValidationResult { Field = field };
        if (field == "plotNumber")
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                result.Status = "invalid";
                result.Message = "Plot Number is required.";
            }
            else if (value.Length < 3)
            {
                result.Status = "invalid";
                result.Message = "Plot Number must be at least 3 characters.";
            }
            else
            {
                result.Status = "valid";
            }
        }
        else
        {
            result.Status = "valid";
        }
        await Clients.Caller.SendAsync("ReceiveValidationResult", result);
    }

    private static ValidationResult Validate(double value, string key, List<Models.GlobalCriteria> criteria, string field, string errorTemplate, bool isMax)
    {
        var criterion = criteria.FirstOrDefault(c => c.Key == key);
        if (criterion == null) return new ValidationResult { Field = field, Status = "valid", Message = "" };

        if (!double.TryParse(criterion.Value, out var threshold))
            return new ValidationResult { Field = field, Status = "valid", Message = "" };

        bool isValid = isMax ? value <= threshold : value >= threshold;
        return new ValidationResult
        {
            Field = field,
            Status = isValid ? "valid" : "invalid",
            Message = isValid ? "" : string.Format(errorTemplate, threshold)
        };
    }

    public async Task NotifyGridCapacityUpdate(string regionId)
    {
        await Clients.All.SendAsync("GridCapacityUpdated", regionId);
    }
}
