using Microsoft.AspNetCore.Mvc;
using Nibras.Api.Data;
using Nibras.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class GridController : ControllerBase
{
    private readonly AppDbContext _db;
    public GridController(AppDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await _db.GridCapacities.ToListAsync());

    [HttpGet("test-capacity")]
    public async Task<IActionResult> TestCapacity([FromQuery] string locationId, [FromQuery] double requestedLoad)
    {
        var region = await _db.GridCapacities.FindAsync(locationId);
        if (region == null) return NotFound(new { message = "Region not found." });

        bool hasCapacity = region.AvailableMw >= requestedLoad;
        return Ok(new
        {
            locationId,
            regionName = region.RegionName,
            requestedLoad,
            availableMw = region.AvailableMw,
            status = hasCapacity ? "Green" : "Red",
            message = hasCapacity
                ? $"Capacity available. {region.AvailableMw} MW free in {region.RegionName}."
                : $"Grid saturated. Only {region.AvailableMw} MW available in {region.RegionName}, but {requestedLoad} MW requested.",
            utilizationPercent = region.UtilizationPercent
        });
    }
}
