import { NextRequest, NextResponse } from 'next/server';

/**
 * Proxy API to fetch Roblox user identity information without CORS issues
 * @param request The incoming request with username query parameter
 * @returns User identity information including username, display name, user ID, and avatar URL
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get('username');

    if (!username) {
      return NextResponse.json({ error: 'Username is required' }, { status: 400 });
    }

    const userResponse = await fetch(`https://users.roblox.com/v1/usernames/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        usernames: [username],
        excludeBannedUsers: false,
      }),
    });

    if (!userResponse.ok) {
      return NextResponse.json(
        { error: 'Failed to fetch user from Roblox API' },
        { status: userResponse.status }
      );
    }

    const userData = await userResponse.json();

    if (!userData.data || userData.data.length === 0) {
      return NextResponse.json({
        username,
        displayName: username,
        userId: '',
        avatarUrl: '',
      });
    }

    const user = userData.data[0];
    const userId = user.id.toString();
    const displayName = user.displayName || user.name;

    const avatarResponse = await fetch(`${request.nextUrl.origin}/api/roblox/avatar/${userId}`, {
      headers: {
        Accept: 'application/json',
      },
    });

    let avatarUrl = '';
    if (avatarResponse.ok) {
      const avatarData = await avatarResponse.json();
      avatarUrl = avatarData.imageUrl || '';
    }

    return NextResponse.json({
      username: user.name,
      displayName: displayName,
      userId,
      avatarUrl,
    });
  } catch (error) {
    console.error('Error proxying Roblox identity:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
