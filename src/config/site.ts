function normalizeUrl(value: string | undefined, fallback: string): string {
  const raw = value?.trim();
  if (!raw) return fallback;
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol).toString().replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

function normalizeOptionalUrl(value: string | undefined, fallback: string): string {
  const raw = value?.trim();
  if (raw === undefined) return fallback;
  if (!raw) return "";
  if (raw.startsWith("/") || raw.startsWith("mailto:")) return raw;
  return normalizeUrl(raw, fallback);
}

const appName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "FTChat";
const appUrl = normalizeUrl(process.env.NEXT_PUBLIC_APP_URL, "http://localhost:3000");
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@example.com";
const supportName = process.env.NEXT_PUBLIC_SUPPORT_NAME?.trim() || `${appName} Support`;
const companyName = process.env.NEXT_PUBLIC_COMPANY_NAME?.trim() ?? "Your Company";
const companyUrl = normalizeOptionalUrl(process.env.NEXT_PUBLIC_COMPANY_URL, appUrl);
const twitterHandle = process.env.NEXT_PUBLIC_TWITTER_HANDLE?.trim() || "";

/**
 * Central branding, links, and deployment configuration for the Next.js app.
 * Any self-hoster can customize all values here or override them via NEXT_PUBLIC_* env vars.
 */
export const siteConfig = {
  name: appName,
  tagline:
    process.env.NEXT_PUBLIC_APP_TAGLINE?.trim() ||
    "Turn your docs into an instant AI support chatbot",
  description:
    process.env.NEXT_PUBLIC_APP_DESCRIPTION?.trim() ||
    "Turn your docs, FAQs, and files into an instant embeddable AI support chatbot for your website.",
  url: appUrl,
  defaultAssistantName:
    process.env.NEXT_PUBLIC_DEFAULT_ASSISTANT_NAME?.trim() || `${appName} Assistant`,
  defaultWorkspaceName: `${appName} Workspace`,
  support: {
    name: supportName,
    email: supportEmail,
  },
  company: {
    name: companyName,
    url: companyUrl,
  },
  social: {
    twitterHandle,
  },
  links: {
    privacy: normalizeOptionalUrl(process.env.NEXT_PUBLIC_PRIVACY_URL, ""),
    terms: normalizeOptionalUrl(process.env.NEXT_PUBLIC_TERMS_URL, ""),
    contact: normalizeOptionalUrl(
      process.env.NEXT_PUBLIC_CONTACT_URL,
      supportEmail ? `mailto:${supportEmail}` : ""
    ),
    github: normalizeOptionalUrl(
      process.env.NEXT_PUBLIC_GITHUB_URL,
      "https://github.com/your-org/ftchat"
    ),
    twitter: normalizeOptionalUrl(process.env.NEXT_PUBLIC_TWITTER_URL, ""),
  },
  billing: {
    fastspring: {
      storefrontUrl: normalizeUrl(
        process.env.NEXT_PUBLIC_FASTSPRING_STOREFRONT_URL,
        "https://your-store.onfastspring.com"
      ),
      popupStorefront: (
        process.env.NEXT_PUBLIC_FASTSPRING_POPUP_STOREFRONT?.trim() ||
        "your-store.test.onfastspring.com/popup-your-store"
      )
        .replace(/^https?:\/\//i, "")
        .replace(/\/+$/, ""),
      accountPortalUrl: normalizeUrl(
        process.env.NEXT_PUBLIC_FASTSPRING_ACCOUNT_PORTAL_URL,
        "https://your-store.test.onfastspring.com/account"
      ),
      testMode: process.env.NEXT_PUBLIC_FASTSPRING_TEST_MODE !== "false",
      productPrefix: process.env.NEXT_PUBLIC_FASTSPRING_PRODUCT_PREFIX?.trim() || "ftchat",
    },
  },
};

export type SiteConfig = typeof siteConfig;
