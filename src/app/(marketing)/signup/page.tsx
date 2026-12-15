import type { Metadata } from "next";
import { SignupForm } from "./SignupForm";
import { JsonLd, getBreadcrumbJsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    `Sign up free for ${siteConfig.name}. Upload files, crawl docs, and build your custom AI support chatbot in minutes.`,
  alternates: {
    canonical: "/signup",
  },
  openGraph: {
    title: `Create Account — ${siteConfig.name} AI Support Assistant`,
    description:
      `Sign up free for ${siteConfig.name}. Upload files, crawl docs, and build your custom AI support chatbot.`,
    url: "/signup",
    siteName: siteConfig.name,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} Sign Up`,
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
    title: `Create Account — ${siteConfig.name} AI Support Assistant`,
    description:
      `Sign up free for ${siteConfig.name}. Upload files, crawl docs, and build your custom AI support chatbot.`,
    images: ["/twitter-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function SignupPage() {
  const breadcrumbs = [
    { name: "Home", item: "/" },
    { name: "Sign Up", item: "/signup" },
  ];

  return (
    <>
      <JsonLd data={getBreadcrumbJsonLd(breadcrumbs)} />
      <SignupForm />
    </>
  );
}
