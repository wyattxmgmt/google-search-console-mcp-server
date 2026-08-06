import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { OAuth2Client } from "google-auth-library";
import { google } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly", "https://www.googleapis.com/auth/webmasters"];

export interface AuthConfig {
  mode: "oauth" | "service-account";
  credentialsPath: string;
  tokenPath?: string;
}

function resolveConfig(): AuthConfig {
  const serviceAccountPath = process.env.GSC_SERVICE_ACCOUNT_KEY_PATH;
  const oauthCredsPath = process.env.GSC_OAUTH_CREDENTIALS_PATH;
  const tokenPath = process.env.GSC_OAUTH_TOKEN_PATH ?? path.join(process.cwd(), ".gsc-token.json");

  if (serviceAccountPath) {
    return { mode: "service-account", credentialsPath: serviceAccountPath };
  }
  if (oauthCredsPath) {
    return { mode: "oauth", credentialsPath: oauthCredsPath, tokenPath };
  }
  throw new Error(
    "No credentials configured. Set GSC_SERVICE_ACCOUNT_KEY_PATH or GSC_OAUTH_CREDENTIALS_PATH (see README)."
  );
}

async function loadServiceAccountClient(credentialsPath: string) {
  const raw = await readFile(credentialsPath, "utf-8");
  const key = JSON.parse(raw);
  const auth = new google.auth.GoogleAuth({
    credentials: key,
    scopes: SCOPES,
  });
  return auth.getClient();
}

async function loadOAuthClient(credentialsPath: string, tokenPath: string) {
  const raw = await readFile(credentialsPath, "utf-8");
  const parsed = JSON.parse(raw);
  const creds = parsed.installed ?? parsed.web;
  if (!creds) {
    throw new Error("Unrecognized OAuth client credentials file (expected 'installed' or 'web' key).");
  }
  const { client_id, client_secret, redirect_uris } = creds;
  const client = new OAuth2Client(client_id, client_secret, redirect_uris?.[0]);

  if (!existsSync(tokenPath)) {
    throw new Error(
      `No cached OAuth token found at ${tokenPath}. Run "npm run auth" to complete the one-time login first.`
    );
  }
  const token = JSON.parse(await readFile(tokenPath, "utf-8"));
  client.setCredentials(token);
  return client;
}

let cachedClient: OAuth2Client | Awaited<ReturnType<typeof loadServiceAccountClient>> | null = null;

export async function getAuthClient() {
  if (cachedClient) return cachedClient;
  const config = resolveConfig();
  cachedClient =
    config.mode === "service-account"
      ? await loadServiceAccountClient(config.credentialsPath)
      : await loadOAuthClient(config.credentialsPath, config.tokenPath!);
  return cachedClient;
}

export { SCOPES };
