using Nibras.Api.Models;

namespace Nibras.Api.Services;

public interface IAuditService
{
    Task LogAsync(string adminId, string adminName, string actionType, string entityName, string previousValue, string newValue);
    IEnumerable<AuditLog> GetLogs(int page, int pageSize);
}

public class AuditService : IAuditService
{
    private readonly List<AuditLog> _logs = new();

    public Task LogAsync(string adminId, string adminName, string actionType, string entityName, string previousValue, string newValue)
    {
        _logs.Insert(0, new AuditLog
        {
            AdminId = adminId,
            AdminName = adminName,
            ActionType = actionType,
            EntityName = entityName,
            PreviousValue = previousValue,
            NewValue = newValue,
            Timestamp = DateTimeOffset.UtcNow
        });
        return Task.CompletedTask;
    }

    public IEnumerable<AuditLog> GetLogs(int page, int pageSize) =>
        _logs.Skip((page - 1) * pageSize).Take(pageSize);
}
