// Roblox's user-blocking-api endpoints reject requests without an RBXEventTrackerV2 cookie.
interface TrackerCache {
  browserId: string | null;
  createDate: string | null;
  lastGenerated: number;
  cacheDuration: number;
}

const trackerCache: TrackerCache = {
  browserId: null,
  createDate: null,
  lastGenerated: 0,
  cacheDuration: 15 * 60 * 1000 + Math.floor(Math.random() * 15 * 60 * 1000),
};

export function makeEventTracker(): string {
  const now = Date.now();
  if (
    !trackerCache.browserId ||
    !trackerCache.createDate ||
    now - trackerCache.lastGenerated > trackerCache.cacheDuration
  ) {
    const roundedTimestamp =
      Math.floor(now / (5 * 60 * 1000)) * (5 * 60 * 1000);
    const randomComponent = Math.floor(Math.random() * 1000);
    trackerCache.browserId = `${roundedTimestamp}${randomComponent.toString().padStart(3, "0")}`;
    const createDateTime = new Date(roundedTimestamp);
    const month = (createDateTime.getMonth() + 1).toString().padStart(2, "0");
    const day = createDateTime.getDate().toString().padStart(2, "0");
    const year = createDateTime.getFullYear();
    const hours = createDateTime.getHours().toString().padStart(2, "0");
    const minutes = createDateTime.getMinutes().toString().padStart(2, "0");
    const seconds = createDateTime.getSeconds().toString().padStart(2, "0");
    trackerCache.createDate = `${month}/${day}/${year} ${hours}:${minutes}:${seconds}`;
    trackerCache.lastGenerated = now;
    trackerCache.cacheDuration =
      15 * 60 * 1000 + Math.floor(Math.random() * 15 * 60 * 1000);
  }

  // Fake rbxid: 7-10 digits, first digit non-zero.
  const length = Math.floor(Math.random() * 4) + 7;
  let id = Math.floor(Math.random() * 9 + 1).toString();
  for (let i = 1; i < length; i++)
    id += Math.floor(Math.random() * 10).toString();

  return `RBXEventTrackerV2=CreateDate=${trackerCache.createDate}&rbxid=${id}&browserid=${trackerCache.browserId}`;
}
