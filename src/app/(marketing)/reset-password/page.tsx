import type { Metadata } from "next";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { JsonLd, getBreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Reset Password",
  description:
    `Reset your password for your ${siteConfig.name} account to regain access to your AI chatbot workspace.`,
  alternates: {
    canonical: "/reset-password",
  },
  openGraph: {
    title: `Reset Password — ${siteConfig.name}`,
    description: `Reset your password for your ${siteConfig.name} account.`,
    url: "/reset-password",
    siteName: siteConfig.name,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} Reset Password`,
        type: "image/png",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    ...(siteConfig.social.twitterHandle
      ? {
          site: siteConfig.social.twitterHandle,
          creator: siteConfig.social.twitterHandle,
        }
      : {}),
    title: `Reset Password — ${siteConfig.name}`,
    description: `Reset your password for your ${siteConfig.name} account.`,
    images: ["/twitter-image.png"],
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function ResetPasswordPage() {
  const breadcrumbs = [
    { name: "Home", item: "/" },
    { name: "Reset Password", item: "/reset-password" },
  ];

  return (
    <>
      <JsonLd data={getBreadcrumbJsonLd(breadcrumbs)} />
      <ResetPasswordForm />
    </>
  );
}
