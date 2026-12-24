import { google, searchconsole_v1 } from "googleapis";
import { getAuthClient } from "./auth.js";

async function getClient(): Promise<searchconsole_v1.Searchconsole> {
  const auth = await getAuthClient();
  return google.searchconsole({ version: "v1", auth: auth as any });
}

export async function listSites() {
  const sc = await getClient();
  const res = await sc.sites.list();
  return res.data.siteEntry ?? [];
}

export interface SearchAnalyticsParams {
  siteUrl: string;
  startDate: string;
  endDate: string;
  dimensions?: string[];
  searchType?: "web" | "webMultimodal" | "image" | "video" | "news" | "discover" | "googleNews";
  scope?: "overall" | "generativeAi";
  rowLimit?: number;
  startRow?: number;
  dimensionFilterGroups?: searchconsole_v1.Schema$ApiDimensionFilterGroup[];
}

// googleapis does not type "scope" yet (added to the API on 2026-12-09), but it sends the body as given.
type SearchAnalyticsRequest = searchconsole_v1.Schema$SearchAnalyticsQueryRequest & { scope?: string };

export async function querySearchAnalytics(params: SearchAnalyticsParams) {
  const sc = await getClient();
  const requestBody: SearchAnalyticsRequest = {
    startDate: params.startDate,
    endDate: params.endDate,
    dimensions: params.dimensions,
    type: params.searchType,
    scope: params.scope,
    rowLimit: params.rowLimit ?? 1000,
    startRow: params.startRow ?? 0,
    dimensionFilterGroups: params.dimensionFilterGroups,
  };
  const res = await sc.searchanalytics.query({ siteUrl: params.siteUrl, requestBody });
  return res.data.rows ?? [];
}

export async function listSitemaps(siteUrl: string) {
  const sc = await getClient();
  const res = await sc.sitemaps.list({ siteUrl });
  return res.data.sitemap ?? [];
}

export async function getSitemap(siteUrl: string, feedpath: string) {
  const sc = await getClient();
  const res = await sc.sitemaps.get({ siteUrl, feedpath });
  return res.data;
}

export async function submitSitemap(siteUrl: string, feedpath: string) {
  const sc = await getClient();
  await sc.sitemaps.submit({ siteUrl, feedpath });
  return { submitted: true, feedpath };
}

export async function deleteSitemap(siteUrl: string, feedpath: string) {
  const sc = await getClient();
  await sc.sitemaps.delete({ siteUrl, feedpath });
  return { deleted: true, feedpath };
}

export async function inspectUrl(siteUrl: string, inspectionUrl: string, languageCode = "en-US") {
  const auth = await getAuthClient();
  const inspClient = google.searchconsole({ version: "v1", auth: auth as any });
  const res = await inspClient.urlInspection.index.inspect({
    requestBody: {
      inspectionUrl,
      siteUrl,
      languageCode,
    },
  });
  return res.data;
}
