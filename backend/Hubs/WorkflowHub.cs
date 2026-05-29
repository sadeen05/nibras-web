using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;

namespace Nibras.Api.Hubs;

[Authorize]
public class WorkflowHub : Hub
{
    // The HubContext can be injected into Controllers to call Clients.User(userId).SendAsync
    // We don't need explicit methods here unless the client needs to invoke them directly.
    
    public override Task OnConnectedAsync()
    {
        // By default, ASP.NET Core SignalR uses the NameIdentifier claim or the Name framework property to map users.
        // We can just utilize IHubContext<WorkflowHub>.Clients.User(userEmail) since we set ClaimsIdentity.DefaultNameClaimType
        // to the email in our JWT creation (if applicable), or if the Jwt configuration does it automatically.
        // Actually, for simplicity and to guarantee delivery, we could manage a static dictionary of connected users,
        // but it is better to rely on ASP.NET 'User' tracking. Let's just log connection for debugging.
        Console.WriteLine($"WorkflowHub: Connected {Context.UserIdentifier}");
        return base.OnConnectedAsync();
    }
}
