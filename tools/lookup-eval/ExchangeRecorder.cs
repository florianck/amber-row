namespace AmberRow.LookupEval;

using System.Diagnostics;
using System.Net;
using System.Text;

internal sealed class ExchangeRecorder(Spending spending) : DelegatingHandler
{
    private static readonly AsyncLocal<List<Exchange>?> Current = new();

    public static IReadOnlyList<Exchange> StartCase() => Current.Value = [];

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    )
    {
        var content = request.Content is null
            ? "{}"
            : await request.Content.ReadAsStringAsync(cancellationToken);
        var exchange = new Exchange(content);
        if (spending.Reserve(exchange.AtMost) is not { } book)
        {
            return new HttpResponseMessage(HttpStatusCode.PaymentRequired)
            {
                Content = new StringContent("{}"),
            };
        }

        Current.Value?.Add(exchange);
        var started = Stopwatch.GetTimestamp();
        try
        {
            var response = await base.SendAsync(request, cancellationToken);
            exchange.Status = (int)response.StatusCode;
            var body = new RecordedStream(
                await response.Content.ReadAsStreamAsync(cancellationToken),
                received =>
                {
                    exchange.Received = received;
                    exchange.Seconds = Stopwatch.GetElapsedTime(started).TotalSeconds;
                    book(exchange.Dollars);
                }
            );
            var recorded = new StreamContent(body);
            recorded.Headers.ContentType = response.Content.Headers.ContentType;
            response.Content = recorded;
            return response;
        }
        catch
        {
            book(null);
            throw;
        }
    }

    private sealed class RecordedStream(Stream inner, Action<string> ended) : Stream
    {
        private readonly MemoryStream received = new();
        private bool closed;

        public override bool CanRead => true;

        public override bool CanSeek => false;

        public override bool CanWrite => false;

        public override long Length => throw new NotSupportedException();

        public override long Position
        {
            get => throw new NotSupportedException();
            set => throw new NotSupportedException();
        }

        public override int Read(byte[] buffer, int offset, int count)
        {
            var read = inner.Read(buffer, offset, count);
            received.Write(buffer, offset, read);
            return read;
        }

        public override async ValueTask<int> ReadAsync(
            Memory<byte> buffer,
            CancellationToken cancellationToken = default
        )
        {
            var read = await inner.ReadAsync(buffer, cancellationToken);
            received.Write(buffer.Span[..read]);
            return read;
        }

        public override Task<int> ReadAsync(
            byte[] buffer,
            int offset,
            int count,
            CancellationToken cancellationToken
        ) => ReadAsync(buffer.AsMemory(offset, count), cancellationToken).AsTask();

        public override void Flush() { }

        public override long Seek(long offset, SeekOrigin origin) =>
            throw new NotSupportedException();

        public override void SetLength(long value) => throw new NotSupportedException();

        public override void Write(byte[] buffer, int offset, int count) =>
            throw new NotSupportedException();

        protected override void Dispose(bool disposing)
        {
            if (disposing && !closed)
            {
                closed = true;
                ended(Encoding.UTF8.GetString(received.ToArray()));
                received.Dispose();
                inner.Dispose();
            }

            base.Dispose(disposing);
        }
    }
}
