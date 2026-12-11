using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net.WebSockets;
using System.Threading;
using System.Threading.Tasks;

namespace SkillShareVR.Hybrid
{
    public sealed class RoomConnection : IDisposable
    {
        private readonly ClientWebSocket socket = new ClientWebSocket();
        private readonly CancellationTokenSource stop = new CancellationTokenSource();
        private readonly ConcurrentQueue<RoomMessage> inbox = new ConcurrentQueue<RoomMessage>();
        private readonly SemaphoreSlim sendLock = new SemaphoreSlim(1);
        private volatile bool disposed;

        public bool IsOpen => !disposed && socket.State == WebSocketState.Open;
        public bool TryRead(out RoomMessage message) => inbox.TryDequeue(out message);

        public async Task ConnectAsync(Uri endpoint, RoomCommand request)
        {
            try
            {
                socket.Options.SetRequestHeader("Origin", RoomProtocol.Origin(endpoint));
                using (var timeout = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
                {
                    timeout.CancelAfter(TimeSpan.FromSeconds(12));
                    await socket.ConnectAsync(endpoint, timeout.Token).ConfigureAwait(false);
                }
                await SendAsync(request).ConfigureAwait(false);

                var bytes = new byte[8192];
                while (IsOpen)
                {
                    using var packet = new MemoryStream();
                    WebSocketReceiveResult chunk;
                    do
                    {
                        chunk = await socket.ReceiveAsync(new ArraySegment<byte>(bytes), stop.Token).ConfigureAwait(false);
                        if (chunk.MessageType == WebSocketMessageType.Close)
                        {
                            await socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "", stop.Token).ConfigureAwait(false);
                            return;
                        }
                        if (chunk.MessageType != WebSocketMessageType.Text || packet.Length + chunk.Count > 65536)
                            return;
                        packet.Write(bytes, 0, chunk.Count);
                    } while (!chunk.EndOfMessage);
                    packet.Position = 0;
                    inbox.Enqueue(RoomProtocol.Decode(packet));
                }
            }
            catch (Exception error)
            {
                if (!disposed)
                {
                    if (error is not OperationCanceledException)
                        UnityEngine.Debug.LogWarning($"Classroom room connection: {error}");
                    inbox.Enqueue(new RoomMessage { type = "transport-error", message = error.Message });
                }
            }
            finally
            {
                if (!disposed)
                    inbox.Enqueue(new RoomMessage { type = "transport-closed" });
            }
        }

        public async Task SendAsync(RoomCommand request)
        {
            try
            {
                await sendLock.WaitAsync(stop.Token).ConfigureAwait(false);
                try
                {
                    if (IsOpen)
                    {
                        byte[] bytes = RoomProtocol.Encode(request);
                        await socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text,
                            true, stop.Token).ConfigureAwait(false);
                    }
                }
                finally { sendLock.Release(); }
            }
            catch (Exception error) when (error is WebSocketException or OperationCanceledException or ObjectDisposedException)
            {
                if (!disposed)
                    inbox.Enqueue(new RoomMessage { type = "transport-error", message = error.Message });
            }
        }

        public void Dispose()
        {
            if (disposed) return;
            disposed = true;
            stop.Cancel();
            socket.Dispose();
        }
    }
}
