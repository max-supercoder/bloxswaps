import { cn } from "@heroui/react";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import type { IconType } from "react-icons";
import {
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaTiktok,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { FiGlobe } from "react-icons/fi";
import { SiRoblox } from "react-icons/si";

const PLATFORMS: Record<string, { label: string; Icon: IconType }> = {
  "linkedin.com": { label: "LinkedIn", Icon: FaLinkedin },
  "twitter.com": { label: "X (Twitter)", Icon: FaXTwitter },
  "x.com": { label: "X (Twitter)", Icon: FaXTwitter },
  "instagram.com": { label: "Instagram", Icon: FaInstagram },
  "github.com": { label: "GitHub", Icon: FaGithub },
  "youtube.com": { label: "YouTube", Icon: FaYoutube },
  "tiktok.com": { label: "TikTok", Icon: FaTiktok },
  "roblox.com": { label: "Roblox", Icon: SiRoblox },
};

const WEBSITE = { label: "Website", Icon: FiGlobe };

// An editor can paste anything into socialLinks, so an unparseable value falls
// back to the generic website icon rather than throwing.
function resolvePlatform(url: string) {
  try {
    return PLATFORMS[new URL(url).hostname.replace(/^www\./, "")] ?? WEBSITE;
  } catch {
    return WEBSITE;
  }
}

interface AuthorSocialLinksProps {
  links: Author["socialLinks"];
  className?: string;
  iconClassName?: string;
}

export function AuthorSocialLinks({
  links,
  className,
  iconClassName,
}: AuthorSocialLinksProps) {
  const urls = links?.filter((url): url is string => !!url) ?? [];
  if (urls.length === 0) return null;

  return (
    <div className={cn("flex gap-2", className)}>
      {urls.map((url) => {
        const { label, Icon } = resolvePlatform(url);
        return (
          <a
            key={url}
            className="text-white/40 transition-colors duration-200 hover:text-accent-hover"
            href={url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Icon className={cn("size-5", iconClassName)} />
            <span className="sr-only">{label}</span>
          </a>
        );
      })}
    </div>
  );
}
