namespace AmberRow.Api.Photos;

using AmberRow.Domain;

internal sealed class PhotoAddresses(string? publicBaseUrl)
{
    public const string PublicBaseUrlSetting = "PhotoStore:PublicBaseUrl";

    public string? Of(PhotoKey? photo) => photo is null ? null : Address(photo);

    public string Address(PhotoKey photo) =>
        $"{(publicBaseUrl ?? throw new InvalidOperationException($"The setting '{PublicBaseUrlSetting}' is not configured.")).TrimEnd('/')}/{photo.Value}";
}
