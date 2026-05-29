namespace Nibras.Api.Models;

public class ContractData
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid LandParcelId { get; set; }
    public string MarkdownContent { get; set; } = string.Empty;
    public double YieldMWh { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
