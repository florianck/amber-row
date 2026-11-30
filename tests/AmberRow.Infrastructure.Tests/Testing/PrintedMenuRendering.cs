namespace AmberRow.Infrastructure.Tests.Testing;

using AmberRow.Application.Menus;
using AmberRow.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using QuestPDF.Infrastructure;

public sealed class PrintedMenuRendering : IDisposable
{
    public const string PublicBaseUrl = "https://amber-row.test";

    private readonly ServiceProvider services;

    public PrintedMenuRendering(int? photoDpi = null)
    {
        var settings = new Dictionary<string, string?>(StringComparer.Ordinal)
        {
            ["ConnectionStrings:AmberRow"] = "Host=localhost;Database=unused",
            ["PublicBaseUrl"] = PublicBaseUrl,
        };
        if (photoDpi is { } dpi)
        {
            settings["PrintedMenu:PhotoDpi"] = dpi.ToString(
                System.Globalization.CultureInfo.InvariantCulture
            );
        }

        services = new ServiceCollection()
            .AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(settings).Build())
            .BuildServiceProvider();
    }

    public IPrintedMenuRenderer Renderer => services.GetRequiredService<IPrintedMenuRenderer>();

    public IDocument Document(PrintedMenu printedMenu) =>
        services.GetRequiredService<Func<PrintedMenu, IDocument>>()(printedMenu);

    public MenuLink LinkTo(Guid cabinet) =>
        services.GetRequiredService<IMenuLinks>().To(new Domain.Cabinets.CabinetId(cabinet));

    public void Dispose() => services.Dispose();
}
