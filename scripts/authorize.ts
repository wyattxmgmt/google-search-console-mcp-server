import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import { URL } from "node:url";
import { OAuth2Client } from "google-auth-library";
import { SCOPES } from "../src/auth.js";

async function main() {
  const credentialsPath = process.env.GSC_OAUTH_CREDENTIALS_PATH;
  if (!credentialsPath) {
    console.error("Set GSC_OAUTH_CREDENTIALS_PATH to your downloaded OAuth client JSON file and re-run.");
    process.exit(1);
  }

  const tokenPath = process.env.GSC_OAUTH_TOKEN_PATH ?? path.join(process.cwd(), ".gsc-token.json");
  const raw = await readFile(credentialsPath, "utf-8");
  const parsed = JSON.parse(raw);
  const creds = parsed.installed ?? parsed.web;
  if (!creds) {
    throw new Error("Unrecognized OAuth client credentials file (expected 'installed' or 'web' key).");
  }

  const { client_id, client_secret } = creds;
  const redirectUri = "http://localhost:53682/oauth2callback";
  const client = new OAuth2Client(client_id, client_secret, redirectUri);

  const authUrl = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  console.log("\nOpen this URL in your browser to authorize access to Google Search Console:\n");
  console.log(authUrl + "\n");
  console.log("Waiting for authorization...");

  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (!req.url) return;
      const url = new URL(req.url, redirectUri);
      const authCode = url.searchParams.get("code");
      const error = url.searchParams.get("error");

      if (error) {
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end(`Authorization failed: ${error}. You can close this tab.`);
        server.close();
        reject(new Error(error));
        return;
      }
      if (authCode) {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("Authorization successful! You can close this tab and return to the terminal.");
        server.close();
        resolve(authCode);
      }
    });
    server.listen(53682);
  });

  const { tokens } = await client.getToken(code);
  await writeFile(tokenPath, JSON.stringify(tokens, null, 2), "utf-8");
  console.log(`\nToken saved to ${tokenPath}. You're ready to use the MCP server.`);
}

main().catch((err) => {
  console.error("Authorization failed:", err);
  process.exit(1);
});
