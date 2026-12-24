#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  listSites,
  querySearchAnalytics,
  listSitemaps,
  getSitemap,
  submitSitemap,
  deleteSitemap,
  inspectUrl,
} from "./gsc.js";

const server = new McpServer({
  name: "gsc-mcp-server",
  version: "0.2.0",
});

function textResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
}

server.registerTool(
  "list_sites",
  {
    title: "List Search Console sites",
    description: "List all sites/properties the authenticated account has access to in Google Search Console.",
    inputSchema: {},
  },
  async () => {
    try {
      return textResult(await listSites());
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "query_search_analytics",
  {
    title: "Query Search Analytics",
    description:
      "Query Google Search Console performance data (clicks, impressions, CTR, position) for a site, broken down by dimensions like query, page, country, device, or date. Set scope to 'generativeAi' for AI Overviews and AI Mode data only.",
    inputSchema: {
      siteUrl: z
        .string()
        .describe("The property URL as registered in Search Console, e.g. 'https://example.com/' or 'sc-domain:example.com'"),
      startDate: z.string().describe("Start date in YYYY-MM-DD format"),
      endDate: z.string().describe("End date in YYYY-MM-DD format"),
      dimensions: z
        .array(z.enum(["query", "page", "country", "device", "date", "searchAppearance"]))
        .optional()
        .describe("Dimensions to group results by"),
      searchType: z
        .enum(["web", "webMultimodal", "image", "video", "news", "discover", "googleNews"])
        .optional()
        .describe("Search type to filter on, defaults to web"),
      scope: z
        .enum(["overall", "generativeAi"])
        .optional()
        .describe(
          "'overall' (default) is all results, AI features included. 'generativeAi' is only Google's AI features (AI Overviews and AI Mode combined, or AI features in Discover): clicks, impressions and CTR from 2026-05-18, without position or the query dimension, for searchType web, webMultimodal or discover. These clicks are already part of 'overall', so never add the two together."
        ),
      rowLimit: z.number().int().min(1).max(25000).optional().describe("Max rows to return, defaults to 1000"),
      startRow: z.number().int().min(0).optional().describe("Row offset for pagination, defaults to 0"),
      filters: z
        .array(
          z.object({
            dimension: z.enum(["query", "page", "country", "device", "searchAppearance"]),
            operator: z.enum(["equals", "notEquals", "contains", "notContains", "includingRegex", "excludingRegex"]).optional(),
            expression: z.string(),
          })
        )
        .optional()
        .describe("Optional filters to narrow results, combined with AND"),
    },
  },
  async ({ siteUrl, startDate, endDate, dimensions, searchType, scope, rowLimit, startRow, filters }) => {
    try {
      const dimensionFilterGroups = filters?.length
        ? [
            {
              filters: filters.map((f) => ({
                dimension: f.dimension,
                operator: f.operator ?? "equals",
                expression: f.expression,
              })),
            },
          ]
        : undefined;
      const rows = await querySearchAnalytics({
        siteUrl,
        startDate,
        endDate,
        dimensions,
        searchType,
        scope,
        rowLimit,
        startRow,
        dimensionFilterGroups,
      });
      return textResult(rows);
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "list_sitemaps",
  {
    title: "List sitemaps",
    description: "List all sitemaps submitted for a Search Console property.",
    inputSchema: {
      siteUrl: z.string().describe("The property URL as registered in Search Console"),
    },
  },
  async ({ siteUrl }) => {
    try {
      return textResult(await listSitemaps(siteUrl));
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "get_sitemap",
  {
    title: "Get sitemap details",
    description: "Get details and status for a single sitemap.",
    inputSchema: {
      siteUrl: z.string().describe("The property URL as registered in Search Console"),
      feedpath: z.string().describe("Full URL of the sitemap, e.g. https://example.com/sitemap.xml"),
    },
  },
  async ({ siteUrl, feedpath }) => {
    try {
      return textResult(await getSitemap(siteUrl, feedpath));
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "submit_sitemap",
  {
    title: "Submit sitemap",
    description: "Submit a new sitemap to Google Search Console for a property.",
    inputSchema: {
      siteUrl: z.string().describe("The property URL as registered in Search Console"),
      feedpath: z.string().describe("Full URL of the sitemap, e.g. https://example.com/sitemap.xml"),
    },
  },
  async ({ siteUrl, feedpath }) => {
    try {
      return textResult(await submitSitemap(siteUrl, feedpath));
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "delete_sitemap",
  {
    title: "Delete sitemap",
    description: "Remove a sitemap from Google Search Console for a property.",
    inputSchema: {
      siteUrl: z.string().describe("The property URL as registered in Search Console"),
      feedpath: z.string().describe("Full URL of the sitemap, e.g. https://example.com/sitemap.xml"),
    },
  },
  async ({ siteUrl, feedpath }) => {
    try {
      return textResult(await deleteSitemap(siteUrl, feedpath));
    } catch (err) {
      return errorResult(err);
    }
  }
);

server.registerTool(
  "inspect_url",
  {
    title: "Inspect URL",
    description:
      "Run the Search Console URL Inspection tool on a single URL to check indexing status, coverage issues, mobile usability, and more.",
    inputSchema: {
      siteUrl: z.string().describe("The property URL as registered in Search Console"),
      inspectionUrl: z.string().describe("The full URL to inspect"),
      languageCode: z.string().optional().describe("BCP-47 language code for the response, defaults to en-US"),
    },
  },
  async ({ siteUrl, inspectionUrl, languageCode }) => {
    try {
      return textResult(await inspectUrl(siteUrl, inspectionUrl, languageCode));
    } catch (err) {
      return errorResult(err);
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal error starting gsc-mcp-server:", err);
  process.exit(1);
});
