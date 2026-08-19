using BloxSwaps.BotAgent.Contracts;
using BloxSwaps.BotAgent.Core;
using BloxSwaps.BotAgent.Core.Vision;

namespace BloxSwaps.BotAgent.Tests;

public class ClientFrameTests
{
    [Fact]
    public void Lab_wgc_1282x752_crops_to_1280x720_client()
    {
        var capture = RgbImage.Solid(1282, 752, 20, 22, 28);
        var aligned = ClientFrame.Align(capture, PlayerClientSize.Width, PlayerClientSize.Height);
        Assert.Equal(1280, aligned.Width);
        Assert.Equal(720, aligned.Height);
        Assert.Equal((1, 31), ClientFrame.ChromeOrigin(1282, 752, 1280, 720));
    }

    [Fact]
    public void Already_client_sized_frame_is_unchanged()
    {
        var frame = RgbImage.Solid(1280, 720, 10, 10, 10);
        Assert.Same(frame, ClientFrame.Align(frame, 1280, 720));
    }

    [Fact]
    public void Accept_click_y_matches_client_not_title_bar_capture()
    {
        var capture = RgbImage.Solid(1282, 752, 40, 44, 50);
        var (ox, oy) = ClientFrame.ChromeOrigin(1282, 752, 1280, 720);
        capture.FillRect(ox + 1104, oy + 171, 87, 26, 32, 158, 18);
        capture.FillRect(ox + 1196, oy + 173, 83, 22, 180, 45, 40);

        Assert.True(TradeRequestButtons.TryLocate(capture, out var raw, out _));
        var aligned = ClientFrame.Align(capture, 1280, 720);
        Assert.True(TradeRequestButtons.TryLocate(aligned, out var accept, out _));

        Assert.InRange(accept.X, 0.890, 0.905);
        Assert.InRange(accept.Y, 0.248, 0.265);
        Assert.True(raw.Y > accept.Y + 0.02);

        var aim = ButtonAim.TradeRequestAccept([], aligned, ButtonTemplates.Empty, new UiLayout().TradeRequestAccept);
        Assert.InRange(aim.Point.Y, 0.238, 0.258);
        Assert.True(aim.Point.Y < new UiLayout().InventoryFirstSlot.Y);
    }
}
