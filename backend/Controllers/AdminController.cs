using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Nibras.Api.Data;
using Nibras.Api.Models;
using Nibras.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.SignalR;
using Nibras.Api.Hubs;
using System.Text.Json;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IAuditService _audit;
    private readonly IHubContext<ValidationHub> _hub;
    private readonly IHubContext<WorkflowHub> _workflowHub;

    public AdminController(AppDbContext db, IAuditService audit, IHubContext<ValidationHub> hub, IHubContext<WorkflowHub> workflowHub)
    {
        _db = db; _audit = audit; _hub = hub; _workflowHub = workflowHub;
    }

    // ── Criteria ──────────────────────────────────────────────────────────────
    [HttpGet("criteria")]
    public async Task<IActionResult> GetCriteria() =>
        Ok(await _db.GlobalCriteria.ToListAsync());

    [HttpPut("criteria/{key}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateCriteria(string key, [FromBody] UpdateCriteriaDto dto)
    {
        var criterion = await _db.GlobalCriteria.FindAsync(key);
        if (criterion == null) return NotFound();
        var old = criterion.Value;
        criterion.Value = dto.Value;
        criterion.LastUpdatedBy = User.Identity?.Name ?? "Admin";
        criterion.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await _audit.LogAsync(User.Identity?.Name ?? "", User.Identity?.Name ?? "", "Update", "GlobalCriteria", JsonSerializer.Serialize(new { key, value = old }), JsonSerializer.Serialize(new { key, value = dto.Value }));
        await _hub.Clients.All.SendAsync("CriteriaUpdated");
        return Ok(criterion);
    }

    // ── Grid ──────────────────────────────────────────────────────────────────
    [HttpGet("grid")]
    public async Task<IActionResult> GetGrid() =>
        Ok(await _db.GridCapacities.ToListAsync());

    [HttpPut("grid/{regionId}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateGrid(string regionId, [FromBody] UpdateGridDto dto)
    {
        var region = await _db.GridCapacities.FindAsync(regionId);
        if (region == null) return NotFound();
        var oldMw = region.AvailableMw;
        region.AvailableMw = dto.AvailableMw;
        await _db.SaveChangesAsync();
        await _audit.LogAsync(User.Identity?.Name ?? "", User.Identity?.Name ?? "", "Update", "GridCapacity", JsonSerializer.Serialize(new { regionId, availableMw = oldMw }), JsonSerializer.Serialize(new { regionId, availableMw = dto.AvailableMw }));
        await _hub.Clients.All.SendAsync("GridCapacityUpdated", regionId);
        return Ok(region);
    }

    // ── Verifications ─────────────────────────────────────────────────────────
    [HttpGet("verifications")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetVerifications() =>
        Ok(await _db.LandParcels.Where(l => !l.DeedVerified).ToListAsync());

    [HttpPut("verifications/{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateVerification(Guid id, [FromBody] VerificationDto dto)
    {
        var parcel = await _db.LandParcels.FindAsync(id);
        if (parcel == null) return NotFound();
        parcel.DeedVerified = dto.Approved;
        parcel.Status = dto.Approved ? ParcelStatus.Approved : ParcelStatus.Rejected;
        if (dto.Approved)
        {
            parcel.SupervisorId = User.Identity?.Name ?? "Admin";
        }
        else if (!string.IsNullOrWhiteSpace(dto.Reason))
        {
            parcel.RejectionReason = dto.Reason;
        }
        await _db.SaveChangesAsync();
        await _audit.LogAsync(User.Identity?.Name ?? "", User.Identity?.Name ?? "", dto.Approved ? "Approve" : "Reject", "LandParcel", "Pending", dto.Approved ? "Approved" : "Rejected");
        
        if (dto.Approved)
        {
            await _workflowHub.Clients.User(parcel.OwnerId).SendAsync("ReceiveNotification", "Your land has been accepted!");
            await _workflowHub.Clients.All.SendAsync("MarketplaceUpdated");
        }
        return Ok(parcel);
    }

    // ── Audit Log ─────────────────────────────────────────────────────────────
    [HttpGet("audit-log")]
    [Authorize(Roles = "Admin")]
    public IActionResult GetAuditLog([FromQuery] int page = 1, [FromQuery] int pageSize = 20) =>
        Ok(_audit.GetLogs(page, pageSize));
}

public record UpdateCriteriaDto(string Value);
public record UpdateGridDto(double AvailableMw);
public record VerificationDto(bool Approved, string Reason = "");
