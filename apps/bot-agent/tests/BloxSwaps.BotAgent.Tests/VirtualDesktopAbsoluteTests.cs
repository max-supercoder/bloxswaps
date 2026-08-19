using BloxSwaps.BotAgent.Core;

namespace BloxSwaps.BotAgent.Tests;

public class VirtualDesktopAbsoluteTests
{
    [Fact]
    public void Max_is_sendinput_absolute_range()
    {
        Assert.Equal(65535, VirtualDesktopAbsolute.Max);
    }

    [Fact]
    public void Primary_1920x1080_corners_and_center()
    {
        Assert.Equal((0, 0), VirtualDesktopAbsolute.FromScreen(0, 0, 0, 0, 1920, 1080));
        Assert.Equal((65535, 65535), VirtualDesktopAbsolute.FromScreen(1919, 1079, 0, 0, 1920, 1080));
        Assert.Equal((32784, 32797), VirtualDesktopAbsolute.FromScreen(960, 540, 0, 0, 1920, 1080));
    }

    [Fact]
    public void Axis_matches_integer_division_of_the_win32_formula()
    {
        Assert.Equal(32784, VirtualDesktopAbsolute.Axis(960, 0, 1920));
        Assert.Equal(32797, VirtualDesktopAbsolute.Axis(540, 0, 1080));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(1919, 0, 1920));
    }

    [Fact]
    public void Monitor_left_of_primary_uses_negative_origin()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-1920, -1920, 3840));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(1919, -1920, 3840));
        Assert.Equal(0, VirtualDesktopAbsolute.FromScreen(-1920, 100, -1920, 0, 3840, 1080).Dx);
        Assert.Equal(65535, VirtualDesktopAbsolute.FromScreen(1919, 100, -1920, 0, 3840, 1080).Dx);
    }

    [Fact]
    public void Degenerate_size_is_zero()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, 1));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, 0));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(100, 0, -4));
        Assert.Equal((0, 0), VirtualDesktopAbsolute.FromScreen(50, 50, 0, 0, 1, 1));
    }

    [Fact]
    public void Values_outside_the_virtual_desktop_are_clamped()
    {
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-50, 0, 1920));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(2000, 0, 1920));
        Assert.Equal(0, VirtualDesktopAbsolute.Axis(-2000, -1920, 3840));
        Assert.Equal(65535, VirtualDesktopAbsolute.Axis(5000, -1920, 3840));
    }
}
