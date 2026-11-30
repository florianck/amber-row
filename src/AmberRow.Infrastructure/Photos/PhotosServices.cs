namespace AmberRow.Infrastructure.Photos;

using Amazon.Runtime;
using Amazon.S3;
using AmberRow.Application;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

internal static class PhotosServices
{
    public static IServiceCollection AddPhotoStore(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services
            .AddSingleton<IAmazonS3>(_ => Client(Options(configuration)))
            .AddSingleton<IPhotoStore>(provider => new S3PhotoStore(
                provider.GetRequiredService<IAmazonS3>(),
                Options(configuration).Bucket ?? throw Missing(nameof(PhotoStoreOptions.Bucket))
            ));

    private static PhotoStoreOptions Options(IConfiguration configuration) =>
        configuration.GetSection(PhotoStoreOptions.Section).Get<PhotoStoreOptions>() ?? new();

    // Neon Object Storage and RustFS serve buckets under the path, not as subdomains, and do not take the SDK's default trailing checksums.
    private static AmazonS3Client Client(PhotoStoreOptions options) =>
        new(
            new BasicAWSCredentials(
                options.AccessKey ?? throw Missing(nameof(PhotoStoreOptions.AccessKey)),
                options.SecretKey ?? throw Missing(nameof(PhotoStoreOptions.SecretKey))
            ),
            new AmazonS3Config
            {
                ServiceURL = (
                    options.ServiceUrl ?? throw Missing(nameof(PhotoStoreOptions.ServiceUrl))
                ).ToString(),
                ForcePathStyle = true,
                RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
                ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            }
        );

    private static InvalidOperationException Missing(string setting) =>
        new($"The setting '{PhotoStoreOptions.Section}:{setting}' is not configured.");
}
