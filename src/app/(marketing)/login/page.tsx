import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";
import { JsonLd, getBreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Log In",
  description:
    `Sign in to your ${siteConfig.name} organization workspace to manage document ingestion, customization, analytics, and embedding.`,
  alternates: {
    canonical: "/login",
  },
  openGraph: {
    title: `Log In — ${siteConfig.name} AI Support Dashboard`,
    description: `Sign in to your ${siteConfig.name} organization workspace.`,
    url: "/login",
    siteName: siteConfig.name,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} Log In`,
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
    title: `Log In — ${siteConfig.name} AI Support Dashboard`,
    description: `Sign in to your ${siteConfig.name} organization workspace.`,
    images: ["/twitter-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function LoginPage() {
  const breadcrumbs = [
    { name: "Home", item: "/" },
    { name: "Log In", item: "/login" },
  ];

  return (
    <>
      <JsonLd data={getBreadcrumbJsonLd(breadcrumbs)} />
      <LoginForm />
    </>
  );
}
