using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Nibras.Api.Data;
using Nibras.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LandController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly Services.OpenRouterAiService _aiService;
    private readonly Microsoft.AspNetCore.SignalR.IHubContext<Hubs.WorkflowHub> _workflowHub;

    public LandController(AppDbContext db, Services.OpenRouterAiService aiService, Microsoft.AspNetCore.SignalR.IHubContext<Hubs.WorkflowHub> workflowHub)
    {
        _db = db;
        _aiService = aiService;
        _workflowHub = workflowHub;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll() =>
        Ok(await _db.LandParcels.ToListAsync());

    [HttpGet("approved")]
    public async Task<IActionResult> GetApproved([FromQuery] string? regionId)
    {
        var query = _db.LandParcels.Where(l => l.Status == ParcelStatus.Approved && l.DeedVerified);
        if (!string.IsNullOrEmpty(regionId))
        {
            query = query.Where(l => l.RegionId == regionId);
        }
        return Ok(await query.ToListAsync());
    }

    [HttpGet("my-submissions")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "Landowner")]
    public async Task<IActionResult> GetMySubmissions()
    {
        var ownerEmail = User.Identity?.Name;
        if (string.IsNullOrEmpty(ownerEmail)) return Unauthorized();
        return Ok(await _db.LandParcels.Where(l => l.OwnerId == ownerEmail || l.OwnerId == "seed").OrderByDescending(l => l.SubmittedAt).ToListAsync());
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var parcel = await _db.LandParcels.FindAsync(id);
        return parcel == null ? NotFound() : Ok(parcel);
    }

    [HttpPost]
    public async Task<IActionResult> Submit([FromBody] SubmitLandDto dto)
    {
        var parcel = new LandParcel
        {
            OwnerId = dto.OwnerId,
            OwnerName = dto.OwnerName,
            PlotNumber = dto.PlotNumber,
            RegionId = dto.RegionId,
            RegionName = dto.RegionName,
            Latitude = dto.Latitude,
            Longitude = dto.Longitude,
            AreaDonums = dto.AreaDonums,
            SlopePercent = dto.SlopePercent,
            DistanceToGridKm = dto.DistanceToGridKm,
            AvgSolarIrradiance = dto.AvgSolarIrradiance,
            ElevationM = dto.ElevationM,
            Status = ParcelStatus.Pending
        };
        _db.LandParcels.Add(parcel);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetById), new { id = parcel.Id }, parcel);
    }
    [HttpPost("{id}/express-interest")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "Investor")]
    public async Task<IActionResult> ExpressInterest(Guid id)
    {
        var parcel = await _db.LandParcels.FindAsync(id);
        if (parcel == null || parcel.Status != ParcelStatus.Approved) return BadRequest("Parcel not found or not available.");

        parcel.Status = ParcelStatus.Reserved;
        parcel.InvestorId = User.Identity?.Name ?? "Investor";
        await _db.SaveChangesAsync();

        await _workflowHub.Clients.User(parcel.OwnerId).SendAsync("ReceiveNotification", "An investor has selected your land! Starting AI Contract phase.");
        await _workflowHub.Clients.All.SendAsync("MarketplaceUpdated");

        return Ok(parcel);
    }

    [HttpPost("{id}/draft-contract")]
    [Microsoft.AspNetCore.Authorization.Authorize]
    public async Task<IActionResult> DraftContract(Guid id)
    {
        var parcel = await _db.LandParcels.FindAsync(id);
        if (parcel == null || (parcel.Status != ParcelStatus.Reserved && parcel.Status != ParcelStatus.Contracting)) return BadRequest("Invalid parcel state.");

        // If already contracting and contract exists, just return it
        var existing = await _db.Contracts.FirstOrDefaultAsync(c => c.LandParcelId == id);
        if (existing != null)
        {
            return Ok(existing);
        }

        parcel.Status = ParcelStatus.Contracting;

        // Call OpenRouter AI
        var aiOutput = await _aiService.GenerateContractAsync(parcel.AreaDonums, parcel.SlopePercent, parcel.AvgSolarIrradiance, parcel.DistanceToGridKm);

        var contract = new ContractData
        {
            LandParcelId = id,
            YieldMWh = aiOutput.Yield_Prediction,
            MarkdownContent = aiOutput.Contract_Markdown
        };

        _db.Contracts.Add(contract);
        await _db.SaveChangesAsync();

        await _workflowHub.Clients.User(parcel.OwnerId).SendAsync("ReceiveNotification", "Contract draft is ready for review!");
        await _workflowHub.Clients.User(parcel.InvestorId).SendAsync("ReceiveNotification", "Contract draft is ready for review!");

        return Ok(contract);
    }
}

public record SubmitLandDto(
    string OwnerId, string OwnerName, string PlotNumber, string RegionId, string RegionName,
    double Latitude, double Longitude, double AreaDonums, double SlopePercent,
    double DistanceToGridKm, double AvgSolarIrradiance, double ElevationM);
