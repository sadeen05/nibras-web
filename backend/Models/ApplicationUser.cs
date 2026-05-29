using Microsoft.AspNetCore.Identity;

namespace Nibras.Api.Models;

public class ApplicationUser : IdentityUser
{
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty; // "Admin" | "Landowner" | "Investor"
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
