using Microsoft.ML;
using Microsoft.ML.Data;
using Nibras.Api.Models;

namespace Nibras.Api.ML;

public class LandFeatures
{
    public float AreaDonums { get; set; }
    public float SlopePercent { get; set; }
    public float DistanceToGridKm { get; set; }
    public float AvgSolarIrradiance { get; set; }
    public float ElevationM { get; set; }
    public float FeasibilityScore { get; set; }
}

public class ScorePrediction
{
    [ColumnName("Score")]
    public float FeasibilityScore { get; set; }
}

public class FeasibilityReason
{
    public string Factor { get; set; } = string.Empty;
    public string Impact { get; set; } = string.Empty;
    public string Direction { get; set; } = string.Empty;
}

public class FeasibilityResult
{
    public double Score { get; set; }
    public string Grade { get; set; } = string.Empty;
    public List<FeasibilityReason> Reasons { get; set; } = new();
}

public class FeasibilityModel
{
    private readonly MLContext _mlContext;
    private ITransformer? _model;

    public FeasibilityModel()
    {
        _mlContext = new MLContext(seed: 42);
        TrainModel();
    }

    private void TrainModel()
    {
        var random = new Random(42);
        var data = Enumerable.Range(0, 300).Select(_ =>
        {
            var area = (float)(random.NextDouble() * 90 + 5);
            var slope = (float)(random.NextDouble() * 15);
            var dist = (float)(random.NextDouble() * 25);
            var irr = (float)(random.NextDouble() * 3 + 4.5);
            var elev = (float)(random.NextDouble() * 1000 + 100);
            var score = (float)Math.Clamp(
                (area / 100 * 25) + ((10 - slope) / 10 * 20) + ((20 - dist) / 20 * 20) + ((irr - 4.5) / 3 * 25) + ((1100 - elev) / 1000 * 10),
                0, 100);
            return new LandFeatures { AreaDonums = area, SlopePercent = slope, DistanceToGridKm = dist, AvgSolarIrradiance = irr, ElevationM = elev, FeasibilityScore = score };
        }).ToList();

        var dataView = _mlContext.Data.LoadFromEnumerable(data);
        var pipeline = _mlContext.Transforms.Concatenate("Features", nameof(LandFeatures.AreaDonums), nameof(LandFeatures.SlopePercent), nameof(LandFeatures.DistanceToGridKm), nameof(LandFeatures.AvgSolarIrradiance), nameof(LandFeatures.ElevationM))
            .Append(_mlContext.Regression.Trainers.FastTree(labelColumnName: nameof(LandFeatures.FeasibilityScore)));

        _model = pipeline.Fit(dataView);
    }

    public FeasibilityResult Score(LandFeatures input)
    {
        var engine = _mlContext.Model.CreatePredictionEngine<LandFeatures, ScorePrediction>(_model!);
        var prediction = engine.Predict(input);
        var rawScore = Math.Clamp(prediction.FeasibilityScore, 0, 100);

        var reasons = new List<FeasibilityReason>
        {
            new() { Factor = "Land Area", Impact = $"{(input.AreaDonums >= 30 ? "+" : "-")}{Math.Abs(input.AreaDonums / 100 * 25 - 12.5):F0}%", Direction = input.AreaDonums >= 30 ? "positive" : "negative" },
            new() { Factor = "Terrain Flatness", Impact = $"{(input.SlopePercent <= 5 ? "+" : "-")}{Math.Abs((10 - input.SlopePercent) / 10 * 20 - 10):F0}%", Direction = input.SlopePercent <= 5 ? "positive" : "negative" },
            new() { Factor = "Grid Proximity", Impact = $"{(input.DistanceToGridKm <= 10 ? "+" : "-")}{Math.Abs((20 - input.DistanceToGridKm) / 20 * 20 - 10):F0}%", Direction = input.DistanceToGridKm <= 10 ? "positive" : "negative" },
            new() { Factor = "Solar Irradiance", Impact = $"{(input.AvgSolarIrradiance >= 6 ? "+" : "-")}{Math.Abs((input.AvgSolarIrradiance - 4.5) / 3 * 25 - 12.5):F0}%", Direction = input.AvgSolarIrradiance >= 6 ? "positive" : "negative" },
            new() { Factor = "Elevation", Impact = $"{(input.ElevationM <= 800 ? "+" : "-")}{Math.Abs((1100 - input.ElevationM) / 1000 * 10 - 5):F0}%", Direction = input.ElevationM <= 800 ? "positive" : "negative" }
        };

        return new FeasibilityResult
        {
            Score = Math.Round(rawScore, 1),
            Grade = rawScore >= 80 ? "High-Performance" : rawScore >= 60 ? "Standard" : "Low-Viability",
            Reasons = reasons.OrderByDescending(r => r.Direction == "positive").ToList()
        };
    }
}
