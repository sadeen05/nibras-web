using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Nibras.Api.Services;

public class OpenRouterAiService
{
    private readonly HttpClient _http;
    private readonly string _apiKey = "PLACEHOLDER_KEY"; // Will inject from config properly if needed
    private const string ModelName = "google/gemma-4-26b-a4b-it:free";

    public OpenRouterAiService(HttpClient http)
    {
        _http = http;
    }

    public async Task<AiContractResponse> GenerateContractAsync(double area, double slope, double irradiance, double gridDistance)
    {
        // For development, if no API key is provided, we can return dummy data or actually attempt the call.
        // Since the user provided the specific model name, we should build the actual call structure.
        var requestBody = new
        {
            model = ModelName,
            messages = new[]
            {
                new { role = "system", content = "You are a Technical Solar Engineer & Legal Advisor. Your primary directive is to enforce 'Balanced Rights'—protecting the Landowner's property rights while protecting the Investor's technical access and ROI. Output ONLY valid JSON containing 'yield_prediction' (a number in MWh) and 'contract_markdown' (a formatted markdown legal document)." },
                new { role = "user", content = $"Draft a smart contract for a land parcel with Area: {area} Donums, Slope: {slope}%, Solar Irradiance: {irradiance} kWh/m²/day, Distance to Grid: {gridDistance} km." }
            },
            response_format = new { type = "json_object" }
        };

        var request = new HttpRequestMessage(HttpMethod.Post, "https://openrouter.ai/api/v1/chat/completions");
        request.Headers.Add("Authorization", $"Bearer {_apiKey}");
        request.Content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

        try
        {
            var response = await _http.SendAsync(request);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(content);
                var messageContent = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
                
                if (messageContent != null)
                {
                    // Many open source models wrap JSON in markdown blocks
                    messageContent = messageContent.Replace("```json", "").Replace("```", "").Trim();
                    
                    return JsonSerializer.Deserialize<AiContractResponse>(messageContent, new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) 
                           ?? CreateFallback(area);
                }
            }
            else
            {
                var errorResponse = await response.Content.ReadAsStringAsync();
                Console.WriteLine($"OpenRouter AI request failed! Status: {response.StatusCode}. Response: {errorResponse}");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"OpenRouter AI Error: {ex.Message}");
        }

        return CreateFallback(area);
    }

    private AiContractResponse CreateFallback(double area)
    {
        // Fallback dummy data if API key is invalid or request fails
        return new AiContractResponse
        {
            Yield_Prediction = area * 1.5 * 300 * 0.15, // Dummy calc
            Contract_Markdown = $"# Renewable Energy Lease Agreement\n\n## 1. Parties\nThis agreement ensures Balanced Rights between the Landowner and the Investor...\n\n## 2. Technical Specs\n- Approved for {area} Donums."
        };
    }
}

public class AiContractResponse
{
    [JsonPropertyName("yield_prediction")]
    public double Yield_Prediction { get; set; }

    [JsonPropertyName("contract_markdown")]
    public string Contract_Markdown { get; set; } = string.Empty;
}
