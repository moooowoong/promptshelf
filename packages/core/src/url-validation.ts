import type { ParseResult, SocialPlatform } from "./types.ts";

const IPV4_LOOPBACK_PATTERN = /^127(?:\.\d{1,3}){3}$/;
const IPV6_MAPPED_LOOPBACK_PATTERN = /^::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}$/;

function isForbiddenLocalOrLoopbackHost(rawHostname: string): boolean {
  const host = rawHostname.toLowerCase().replace(/\.+$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "0.0.0.0" ||
    IPV4_LOOPBACK_PATTERN.test(host)
  ) {
    return true;
  }
  if (host.startsWith("[") && host.endsWith("]")) {
    const ipv6 = host.slice(1, -1);
    if (
      ipv6 === "::1" ||
      ipv6 === "::" ||
      ipv6 === "::ffff:0:0" ||
      IPV6_MAPPED_LOOPBACK_PATTERN.test(ipv6)
    ) {
      return true;
    }
  }
  return false;
}

function hasForbiddenUrlChars(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x5c) {
      return true;
    }
  }
  return false;
}

const PLATFORM_HOSTS: Readonly<Record<SocialPlatform, ReadonlySet<string>>> = {
  threads: new Set(["threads.net", "www.threads.net", "threads.com", "www.threads.com"]),
  instagram: new Set(["instagram.com", "www.instagram.com"]),
};

export function validateSafeHttpsUrl(options: {
  readonly rawUrl: unknown;
  readonly fieldName: string;
  readonly allowedHosts?: ReadonlySet<string>;
  readonly requirePath?: boolean;
}): ParseResult<string> {
  if (
    typeof options.rawUrl !== "string" ||
    options.rawUrl.length === 0 ||
    options.rawUrl.length > 512 ||
    hasForbiddenUrlChars(options.rawUrl)
  ) {
    return {
      ok: false,
      error: `${options.fieldName} must be a clean URL string without whitespace, backslashes, or control characters (<= 512 chars)`,
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(options.rawUrl);
  } catch {
    return { ok: false, error: `${options.fieldName} is not a valid URL` };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, error: `${options.fieldName} must use https:` };
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return { ok: false, error: `${options.fieldName} must not include userinfo credentials` };
  }
  if (parsed.port.length > 0) {
    return { ok: false, error: `${options.fieldName} must not specify a custom port` };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (isForbiddenLocalOrLoopbackHost(hostname)) {
    return {
      ok: false,
      error: `${options.fieldName} must not target localhost or loopback addresses`,
    };
  }
  if (options.allowedHosts !== undefined && !options.allowedHosts.has(hostname)) {
    return {
      ok: false,
      error: `${options.fieldName} hostname "${hostname}" is not in the allowed host list`,
    };
  }
  if (options.requirePath === true && parsed.pathname === "/") {
    return { ok: false, error: `${options.fieldName} must include a non-root path` };
  }
  if (parsed.href.length > 512) {
    return {
      ok: false,
      error: `${options.fieldName} normalized URL must be <= 512 characters`,
    };
  }
  return { ok: true, value: parsed.href };
}

export function validatePlatformPostUrl(options: {
  readonly platform: SocialPlatform;
  readonly rawUrl: unknown;
  readonly fieldName: string;
}): ParseResult<string> {
  if (!Object.hasOwn(PLATFORM_HOSTS, options.platform)) {
    return { ok: false, error: `${options.fieldName} uses unsupported platform` };
  }
  return validateSafeHttpsUrl({
    rawUrl: options.rawUrl,
    fieldName: options.fieldName,
    allowedHosts: PLATFORM_HOSTS[options.platform],
    requirePath: true,
  });
}
