namespace AmberRow.Domain.Auth;

using System.Security.Cryptography;
using System.Text;

public sealed class BootstrapCode(string? configured)
{
    public Result Admits(string presented, bool anOwnerExists) =>
        (anOwnerExists, IsTheConfiguredCode(presented)) switch
        {
            (true, _) => AuthErrors.BootstrapClosed,
            (false, false) => AuthErrors.BootstrapCodeWrong,
            (false, true) => Result.Success,
        };

    private bool IsTheConfiguredCode(string presented) =>
        !string.IsNullOrWhiteSpace(configured)
        && CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(configured),
            Encoding.UTF8.GetBytes(presented)
        );
}
