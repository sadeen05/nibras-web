using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Identity;
using Nibras.Api.Models;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace Nibras.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly IConfiguration _config;

    public AuthController(UserManager<ApplicationUser> users, IConfiguration config)
    {
        _users = users; _config = config;
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var user = await _users.FindByEmailAsync(dto.Email);
        if (user == null || !await _users.CheckPasswordAsync(user, dto.Password))
            return Unauthorized(new { message = "Invalid credentials." });

        var roles = await _users.GetRolesAsync(user);
        var token = GenerateJwt(user, roles.FirstOrDefault() ?? "Landowner");
        return Ok(new { token, role = roles.FirstOrDefault(), fullName = user.FullName, email = user.Email });
    }

    [HttpPost("quick-login")]
    public async Task<IActionResult> QuickLogin([FromBody] QuickLoginDto dto)
    {
        var email = dto.Role switch
        {
            "Admin" => "admin@nibras.jo",
            "Investor" => "investor@nibras.jo",
            _ => "landowner@nibras.jo"
        };
        var password = dto.Role switch
        {
            "Admin" => "Admin@123!",
            "Investor" => "Invest@123!",
            _ => "Land@123!"
        };
        return await Login(new LoginDto(email, password));
    }

    private string GenerateJwt(ApplicationUser user, string role)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"] ?? "nibras-super-secret-key-2024-256bit!!"));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id),
            new Claim(ClaimTypes.Name, user.Email!),
            new Claim(ClaimTypes.Role, role),
            new Claim("fullName", user.FullName)
        };
        var token = new JwtSecurityToken(claims: claims, expires: DateTime.UtcNow.AddDays(7), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

public record LoginDto(string Email, string Password);
public record QuickLoginDto(string Role);
