import type { MetadataRoute } from "next";

/**
 * Discovery guidance for legitimate crawlers, not an authorization boundary.
 * The Operations, Partner, and Customer workspaces must remain protected by
 * server-side authentication, authorization and Supabase RLS.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/privacy-policy"],
        disallow: ["/"],
      },
    ],
  };
}
