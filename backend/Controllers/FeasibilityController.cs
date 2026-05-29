using Microsoft.AspNetCore.Mvc;
using Nibras.Api.ML;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class FeasibilityController : ControllerBase
{
    private readonly FeasibilityModel _model;
    public FeasibilityController(FeasibilityModel model) => _model = model;

    [HttpPost("score")]
    public IActionResult Score([FromBody] LandFeatures input)
    {
        var result = _model.Score(input);
        return Ok(result);
    }
}
