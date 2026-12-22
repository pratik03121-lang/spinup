import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function iconProps({ size = 18, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...props,
  };
}

export function ArrowUpRight(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M7 17 17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}

export function ArrowRight(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M4 12h16" />
      <path d="m14 6 6 6-6 6" />
    </svg>
  );
}

export function MapPin(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.8" />
    </svg>
  );
}

export function Phone(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M6.6 3h3l1.5 4-2 1.3a15 15 0 0 0 6.6 6.6l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A17.6 17.6 0 0 1 4.6 5.2 2 2 0 0 1 6.6 3Z" />
    </svg>
  );
}

export function Clock(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

export function Calendar(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3.5" y="5" width="17" height="16" rx="1.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function Close(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="m5 5 14 14M19 5 5 19" />
    </svg>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function ExternalLink(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 4h6v6" />
      <path d="m20 4-9 9" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

export function Mail(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

export function Globe(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9h17M3.5 15h17" />
      <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18Z" />
    </svg>
  );
}

export function Instagram(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Facebook(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14.5 21v-7h2.8l.4-3h-3.2V9.2c0-.9.3-1.5 1.6-1.5H18V5a20 20 0 0 0-2.5-.1c-2.5 0-4.1 1.5-4.1 4.2V11H8.5v3h2.9v7" />
    </svg>
  );
}

export function LinkedIn(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
      <path d="M8 10v7M8 7.2v.1M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </svg>
  );
}

export function YouTube(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <rect x="2.5" y="6" width="19" height="12" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5Z" />
    </svg>
  );
}

export function TikTok(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M14 4v10.5a4 4 0 1 1-3.2-3.9" />
      <path d="M14 4c.4 2.4 1.9 3.9 4.3 4.2" />
    </svg>
  );
}

export function XSocial(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="m4 4 16 16M20 4 4 20" />
    </svg>
  );
}

export function Pinterest(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 20c1-2.2 1.7-4.7 2.2-7.2.3-1.4-1.7-2.3-2.6-.8-.8 1.3-.3 3.1 1.2 3.6" />
      <path d="M10.8 12.8c.4-1.7 1-4.1 3.3-4.1 2 0 2.8 1.2 2.8 2.7 0 2-1.1 3.6-2.8 3.6-1 0-1.7-.7-1.5-1.6" />
    </svg>
  );
}

export function Yelp(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M11 3v7.2M6.4 5.3l4.3 5.4M4.4 11.2l6.9 1.2M7.2 17.7l3.9-5.6" />
      <path d="M13 13.4c2.2-1 4.9-.8 6.5-.3-1 1.7-3 3.1-5.2 3.7-.8.2-1.4-.3-1.4-1.1Z" />
    </svg>
  );
}

export function GoogleG(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M20 12.2c0 4.6-3.1 7.8-8 7.8a8 8 0 1 1 0-16c2.2 0 4 .8 5.4 2.2l-2.2 2.1A4.8 4.8 0 0 0 12 7.4a4.6 4.6 0 1 0 0 9.2c2.5 0 4.2-1.4 4.5-3.5H12v-2.9Z" />
    </svg>
  );
}

export function WhatsApp(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.5A8.4 8.4 0 1 1 20.5 11.6Z" />
      <path d="M8.6 7.8c.4-.1.8.2 1 .7l.6 1.5c.1.3 0 .7-.3 1l-.6.6c.6 1.4 1.7 2.5 3.1 3.1l.6-.6c.3-.3.7-.4 1-.3l1.5.6c.5.2.8.6.7 1-.2 1.2-1.2 2-2.4 2-3.6 0-6.5-2.9-6.5-6.5 0-1.2.8-2.2 1.3-2.4Z" />
    </svg>
  );
}

export function Spark(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    </svg>
  );
}

export function Check(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="m4.5 12.5 5 5 10-11" />
    </svg>
  );
}

export function Compass(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </svg>
  );
}

export function Utensils(props: IconProps) {
  return (
    <svg {...iconProps(props)}>
      <path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10" />
      <path d="M17 3c-1.5 2.2-2 4.5-2 7 0 1.6.7 2.5 2 2.5V21M17 3v9.5M17 12.5c1.3 0 2-.9 2-2.5 0-2.5-.5-4.8-2-7" />
    </svg>
  );
}
