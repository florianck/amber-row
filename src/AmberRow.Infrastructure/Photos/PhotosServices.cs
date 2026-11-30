namespace AmberRow.Infrastructure.Photos;

using AmberRow.Application;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

internal static class PhotosServices
{
    public static IServiceCollection AddPhotoStore(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services.AddSingleton<IPhotoStore>(_ => new S3PhotoStore(
            configuration.GetSection(PhotoStoreOptions.Section).Get<PhotoStoreOptions>() ?? new()
        ));
}
