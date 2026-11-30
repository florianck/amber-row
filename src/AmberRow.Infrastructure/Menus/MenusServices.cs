namespace AmberRow.Infrastructure.Menus;

using AmberRow.Application.Menus;
using AmberRow.Infrastructure.Menus.Printing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

internal static class MenusServices
{
    public static IServiceCollection AddMenusInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration
    ) =>
        services
            .AddScoped<IMenuReader, MenuReader>()
            .AddSingleton<IMenuLinks>(new MenuLinks(configuration[MenuLinks.PublicBaseUrlSetting]))
            .AddPrintedMenus(configuration);
}
