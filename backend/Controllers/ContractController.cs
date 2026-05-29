using Microsoft.AspNetCore.Mvc;
using Nibras.Api.Data;
using Nibras.Api.ML;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ContractController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly FeasibilityModel _ml;
    private static readonly Dictionary<Guid, byte[]> _contracts = new();

    public ContractController(AppDbContext db, FeasibilityModel ml) { _db = db; _ml = ml; }

    [HttpPost("generate")]
    public async Task<IActionResult> Generate([FromBody] ContractRequestDto dto)
    {
        var parcel = await _db.LandParcels.FindAsync(dto.ParcelId);
        if (parcel == null) return NotFound();

        QuestPDF.Settings.License = LicenseType.Community;

        var score = _ml.Score(new LandFeatures
        {
            AreaDonums = (float)parcel.AreaDonums,
            SlopePercent = (float)parcel.SlopePercent,
            DistanceToGridKm = (float)parcel.DistanceToGridKm,
            AvgSolarIrradiance = (float)parcel.AvgSolarIrradiance,
            ElevationM = (float)parcel.ElevationM
        });

        var clauses = new List<string>();
        if (parcel.SlopePercent > 5) clauses.Add("Civil Engineering Adjustment: A terrain-grading surcharge of 8% applies to the total project cost due to slope exceeding 5%.");
        if (score.Score < 70) clauses.Add("Conditional Performance Review: A mandatory 6-month yield review shall be conducted at the 12-month mark of operations.");
        if (parcel.DistanceToGridKm > 10) clauses.Add($"Grid Extension Cost-Sharing: Grid connection infrastructure costs ({parcel.DistanceToGridKm:F1} km from nearest line) shall be shared 60% Investor / 40% Government.");

        var contractId = Guid.NewGuid();
        var pdf = GeneratePdf(parcel, score, clauses, dto.InvestorName, contractId);
        _contracts[contractId] = pdf;

        return Ok(new
        {
            contractId,
            downloadUrl = $"/api/contracts/{contractId}/download",
            score = score.Score,
            grade = score.Grade,
            clauses
        });
    }

    [HttpGet("{id}/download")]
    public IActionResult Download(Guid id)
    {
        if (!_contracts.TryGetValue(id, out var pdf)) return NotFound();
        return File(pdf, "application/pdf", $"nibras-contract-{id}.pdf");
    }

    private static byte[] GeneratePdf(Models.LandParcel parcel, FeasibilityResult score, List<string> clauses, string investorName, Guid contractId)
    {
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(40);
                page.DefaultTextStyle(x => x.FontSize(11));

                page.Header().Column(col =>
                {
                    col.Item().Text("NIBRAS RENEWABLE ENERGY PLATFORM").Bold().FontSize(18).FontColor("#1a6e3c");
                    col.Item().Text("Land Lease Agreement — AI Generated").FontSize(12).FontColor("#555");
                    col.Item().Text($"Contract ID: {contractId}").FontSize(9).FontColor("#999");
                });

                page.Content().Column(col =>
                {
                    col.Item().PaddingTop(20).Text("PARTIES").Bold().FontSize(13);
                    col.Item().Text($"Landowner: {parcel.OwnerName}");
                    col.Item().Text($"Investor: {investorName}");
                    col.Item().Text($"Region: {parcel.RegionName} | Area: {parcel.AreaDonums} Donums");

                    col.Item().PaddingTop(15).Text("AI FEASIBILITY ASSESSMENT").Bold().FontSize(13);
                    col.Item().Text($"Score: {score.Score}/100 — {score.Grade}").FontColor(score.Score >= 80 ? "#1a6e3c" : score.Score >= 60 ? "#b45309" : "#b91c1c");
                    col.Item().Text($"Slope: {parcel.SlopePercent}% | Grid Distance: {parcel.DistanceToGridKm} km | Irradiance: {parcel.AvgSolarIrradiance} kWh/m²/day");

                    col.Item().PaddingTop(15).Text("STANDARD TERMS").Bold().FontSize(13);
                    col.Item().Text("1. This lease is for a 10-year renewable energy development term.");
                    col.Item().Text("2. Rent shall be calculated based on verified energy yield at current NEPCO tariff rates.");
                    col.Item().Text("3. The Investor shall maintain liability insurance for the entire project lifecycle.");

                    if (clauses.Count > 0)
                    {
                        col.Item().PaddingTop(15).Text("DYNAMIC AI-INSERTED CLAUSES").Bold().FontSize(13).FontColor("#b45309");
                        foreach (var (clause, i) in clauses.Select((c, i) => (c, i + 4)))
                            col.Item().Text($"{i}. {clause}");
                    }

                    col.Item().PaddingTop(30).Text("SIGNATURES").Bold().FontSize(13);
                    col.Item().Text($"Landowner: ________________    Date: {DateTime.UtcNow:yyyy-MM-dd}");
                    col.Item().PaddingTop(10).Text($"Investor: ________________    Date: {DateTime.UtcNow:yyyy-MM-dd}");
                    col.Item().PaddingTop(10).Text("Government Authority: ________________    Date: ________");
                });

                page.Footer().Text($"Generated by Nibras AI Platform — {DateTimeOffset.UtcNow:R}").FontSize(8).FontColor("#aaa");
            });
        }).GeneratePdf();
    }
}

public record ContractRequestDto(Guid ParcelId, string InvestorName);
