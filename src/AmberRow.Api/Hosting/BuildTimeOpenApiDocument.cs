namespace AmberRow.Api.Hosting;

using System.Collections.Concurrent;
using System.Reflection;
using System.Xml.Linq;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.AspNetCore.DataProtection.XmlEncryption;

internal static class BuildTimeOpenApiDocument
{
    // Microsoft.Extensions.ApiDescription.Server starts the app through GetDocument.Insider to write
    // openapi.json during the build, where no database exists.
    public static bool IsBeingGenerated =>
        Assembly.GetEntryAssembly()?.GetName().Name == "GetDocument.Insider";

    public static IServiceCollection KeepDataProtectionKeysInMemory(
        this IServiceCollection services
    ) =>
        services.Configure<KeyManagementOptions>(options =>
        {
            options.XmlRepository = new InMemoryXmlRepository();
            options.XmlEncryptor = new NullXmlEncryptor();
        });

    private sealed class InMemoryXmlRepository : IXmlRepository
    {
        private readonly ConcurrentQueue<XElement> elements = new();

        public IReadOnlyCollection<XElement> GetAllElements() => [.. elements];

        public void StoreElement(XElement element, string friendlyName) =>
            elements.Enqueue(element);
    }
}
