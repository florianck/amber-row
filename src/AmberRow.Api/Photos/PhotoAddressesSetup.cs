namespace AmberRow.Api.Photos;

internal static class PhotoAddressesSetup
{
    public static IServiceCollection AddPhotoAddresses(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services.AddSingleton(
            new PhotoAddresses(configuration[PhotoAddresses.PublicBaseUrlSetting])
        );
}
