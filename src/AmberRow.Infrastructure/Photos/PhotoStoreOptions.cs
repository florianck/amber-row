namespace AmberRow.Infrastructure.Photos;

internal sealed class PhotoStoreOptions
{
    public const string Section = "PhotoStore";

    public Uri? ServiceUrl { get; set; }

    public string? Bucket { get; set; }

    public string? AccessKey { get; set; }

    public string? SecretKey { get; set; }
}
