# GSC MCP Server

An [MCP](https://modelcontextprotocol.io) server for Google Search Console. Connect it to Claude Desktop, Claude Code, or any other MCP-compatible client and ask questions about your site's search performance, sitemaps, and indexing status directly in chat.

## What it can do

| Tool | Description |
|---|---|
| `list_sites` | List every property the authenticated account can access |
| `query_search_analytics` | Query clicks, impressions, CTR, and position — grouped by query, page, country, device, or date, with optional filters |
| `list_sitemaps` | List sitemaps submitted for a property |
| `get_sitemap` | Get status/details for one sitemap |
| `submit_sitemap` | Submit a new sitemap |
| `delete_sitemap` | Remove a sitemap |
| `inspect_url` | Run the URL Inspection tool (indexing status, coverage issues, mobile usability) on a single URL |

## Requirements

- Node.js 18+
- A Google account with **Owner or Full user** access to the site(s) in [Google Search Console](https://search.google.com/search-console)

---

## 1. Set up a Google Cloud project

You need a Google Cloud project with the Search Console API enabled, plus one set of credentials. Skip to [2a](#2a-option-a--service-account-recommended-for-most-setups) or [2b](#2b-option-b--oauth-20-use-this-if-you-cant-add-a-service-account-as-a-user) once this part is done.

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create a new project (or pick an existing one).
2. Open **APIs & Services → Library**, search for **"Google Search Console API"**, and click **Enable**.

That's it for the shared setup — everything below branches by auth method.

---

## 2a. Option A — Service account (recommended for most setups)

No browser login required once configured; good for servers, CI, or anyone who doesn't want a token to expire.

1. In Cloud Console, go to **APIs & Services → Credentials → Create Credentials → Service account**.
2. Give it any name (e.g. `gsc-mcp`) and click **Done** (no roles needed at the project level).
3. Open the new service account → **Keys** tab → **Add Key → Create new key → JSON**. This downloads a `.json` key file — save it somewhere safe, e.g. `./gsc-service-account.json` in this project (it's already gitignored).
4. Copy the service account's **email address** (looks like `gsc-mcp@your-project.iam.gserviceaccount.com`).
5. Go to [Google Search Console](https://search.google.com/search-console), open the property you want to expose, go to **Settings → Users and permissions → Add user**, and add the service account's email as a **Full** user.
6. In `.env` (copy from `.env.example`):
   ```
   GSC_SERVICE_ACCOUNT_KEY_PATH=./gsc-service-account.json
   ```

Repeat step 5 for every additional property you want this server to see.

## 2b. Option B — OAuth 2.0 (use this if you can't add a service account as a user)

Uses your own Google login, so it automatically sees every property you personally have access to. Requires a one-time browser authorization.

1. In Cloud Console, go to **APIs & Services → OAuth consent screen**. Choose **External** (or Internal if using Workspace), fill in the required fields, and add your own email as a **test user**. Publishing status can stay "Testing."
2. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application** (not "Desktop" — the CLI login flow here uses a fixed local redirect).
   - Under **Authorized redirect URIs**, add: `http://localhost:53682/oauth2callback`
3. Download the resulting client JSON and save it, e.g. as `./oauth-credentials.json`.
4. In `.env`:
   ```
   GSC_OAUTH_CREDENTIALS_PATH=./oauth-credentials.json
   ```
5. Run the one-time authorization:
   ```bash
   npm run auth
   ```
   This opens a URL for you to visit — log in, grant access, and the CLI will save a token to `.gsc-token.json`. You won't need to repeat this unless you delete the token or revoke access.

---

## 3. Install and build

```bash
git clone https://github.com/wyattxmgmt/gsc-mcp-server.git
cd gsc-mcp-server
npm install
cp .env.example .env   # then edit .env per section 2a or 2b above
npm run build
```

If you're using OAuth, also run `npm run auth` now (see step 5 above).

---

## 4. Connect it to an MCP client

### Claude Desktop / Claude Code

Add this to your MCP config (`claude_desktop_config.json` for Claude Desktop, or `.mcp.json` for Claude Code):

```json
{
  "mcpServers": {
    "gsc": {
      "command": "node",
      "args": ["/absolute/path/to/gsc-mcp-server/dist/index.js"],
      "env": {
        "GSC_SERVICE_ACCOUNT_KEY_PATH": "/absolute/path/to/gsc-service-account.json"
      }
    }
  }
}
```

For OAuth mode, swap the `env` block for:

```json
"env": {
  "GSC_OAUTH_CREDENTIALS_PATH": "/absolute/path/to/oauth-credentials.json",
  "GSC_OAUTH_TOKEN_PATH": "/absolute/path/to/.gsc-token.json"
}
```

Restart the client. You should see the `gsc` server's tools (list_sites, query_search_analytics, etc.) available in a new chat.

### Any other MCP client

The server speaks standard MCP over stdio — point your client at `node dist/index.js` with the same environment variables set, and it will work the same way.

---

## Example prompts once connected

- "List my Search Console properties"
- "What were my top 20 queries for example.com over the last 28 days?"
- "Compare clicks by device for example.com in July vs June"
- "Is https://example.com/some-page indexed? Run a URL inspection."
- "Submit https://example.com/sitemap.xml as a new sitemap"

## Troubleshooting

- **"No credentials configured"** — you need exactly one of `GSC_SERVICE_ACCOUNT_KEY_PATH` or `GSC_OAUTH_CREDENTIALS_PATH` set.
- **"No cached OAuth token found"** — run `npm run auth` first.
- **Empty results from `list_sites`** — the account/service-account tied to your credentials hasn't been added as a user on any property in Search Console (see step 5 in [2a](#2a-option-a--service-account-recommended-for-most-setups)).
- **403 errors on a specific site** — double check the exact `siteUrl` format Search Console uses for that property (e.g. `sc-domain:example.com` for domain properties vs. `https://example.com/` for URL-prefix properties) — see it via `list_sites`.

## Development

```bash
npm run dev    # run directly with tsx, no build step
npm run build  # compile to dist/
```

## License

MIT
