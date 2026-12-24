# Google Search Console MCP Server

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for Google Search Console — connect it to Claude Desktop, Claude Code, or any other MCP-compatible client and ask questions about your site's search analytics (clicks, impressions, CTR, position), sitemaps, and indexing status directly in chat.

## What it can do

| Tool | Description |
|---|---|
| `list_sites` | List every property the authenticated account can access |
| `query_search_analytics` | Query clicks, impressions, CTR, and position — grouped by query, page, country, device, or date, with optional filters. Set `scope` to `generativeAi` for [AI Overviews and AI Mode data](#ai-overviews-and-ai-mode-data) |
| `list_sitemaps` | List sitemaps submitted for a property |
| `get_sitemap` | Get status/details for one sitemap |
| `submit_sitemap` | Submit a new sitemap |
| `delete_sitemap` | Remove a sitemap |
| `inspect_url` | Run the URL Inspection tool (indexing status, coverage issues, mobile usability) on a single URL |

## Requirements

- Node.js 18+
- A Google account with **Owner or Full user** access to the site(s) in [Google Search Console](https://search.google.com/search-console)

---

## 1. Create a Google Cloud project and enable the API

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create a new project (top bar → project dropdown → **New Project**). Give it any name, e.g. `GSC Connection`.

   ![Creating a new Google Cloud project](docs/screenshots/01-create-project.jpg)
2. With that project selected, open **APIs & Services → Library**, search **"Google Search Console API"**, and click **Enable**.

Everything below branches by auth method — pick one.

---

## 2a. Option A — OAuth 2.0 (recommended if this is just for you)

Uses your own Google login, so it automatically sees every property you personally have access to. Requires a browser authorization.

> **Don't stay in "Testing" status.** For an External app in Testing, [Google expires the login after 7 days](https://developers.google.com/identity/protocols/oauth2#expiration) and every request then fails with `invalid_grant`. Publish the app (step 7 below) before you log in. If you haven't created the Google Cloud project yet, you can instead use Google's [Personal mode](https://support.google.com/cloud/answer/15549945), which has no 7-day limit but can only be chosen for a new project. An earlier version of this README said Testing was fine indefinitely. That was wrong.

**Configure the consent screen:**

1. Go to **APIs & Services → OAuth consent screen** (in the newer Cloud Console this is under **Google Auth Platform → Branding**, part of a 4-step setup wizard).
2. **App information**: enter an app name (e.g. `GSC MCP Server`) and your email as the support email → **Next**.

   ![OAuth consent screen App Information step](docs/screenshots/05-oauth-consent-branding.jpg)
3. **Audience**: choose **External** → **Next**.
4. **Contact information**: enter your email → **Next**.
5. **Finish**: accept the policy → **Create**.
6. On the **Audience** page that follows, scroll to **Test users → Add users**, and add your own Google account's email. While the app is in "Testing" status, only test users can log in, and each login expires after 7 days.

   ![Adding a test user under Audience settings](docs/screenshots/02-oauth-test-users.jpg)
7. Still on the **Audience** page, click **Publish app** so the status reads "In production". For your own use you can leave it unverified: Google shows an "unverified app" warning when you log in, which you can click through.

**Create the OAuth client:**

1. Go to **Clients** (left sidebar) → **Create client**.
2. **Application type: Web application** (not "Desktop" — this project's local auth flow expects a fixed redirect URI, which only the Web application type lets you set).
3. Name it anything, e.g. `GSC MCP`.
4. Under **Authorized redirect URIs**, click **Add URI** and enter exactly:
   ```
   http://localhost:53682/oauth2callback
   ```

   ![Creating the OAuth client ID as a Web application](docs/screenshots/04-create-oauth-client.jpg)
5. Click **Create**, then download the client JSON (via the download icon next to the client in the **Clients** list).
6. Save the downloaded file into this project's folder as `oauth-credentials.json`.

   ![oauth-credentials.json saved in the project folder](docs/screenshots/06-credentials-file-location.jpg)

**Configure and authorize:**

1. Copy `.env.example` to `.env` and set (use **absolute paths** — see the note below):
   ```
   GSC_OAUTH_CREDENTIALS_PATH=/absolute/path/to/google-search-console-mcp-server/oauth-credentials.json
   GSC_OAUTH_TOKEN_PATH=/absolute/path/to/google-search-console-mcp-server/.gsc-token.json
   ```
2. Run the login:
   ```bash
   npm run auth
   ```
   This prints a URL — open it in your browser, log in with the Google account that has Search Console access, and approve. The CLI saves a token to `.gsc-token.json`. With a published app you only repeat this if the token is deleted, revoked, or unused for six months.

> **Why absolute paths?** `.env` paths are resolved relative to the *current working directory of whatever process launches the server* — that's your shell when you run `npm run dev`, but it's a different, unpredictable directory when an app like Claude Desktop spawns the server for you. Relative paths (`./oauth-credentials.json`) can silently fail to resolve in that case, causing an unexplained "no credentials" error. Absolute paths always work regardless of who launches the process.

## 2b. Option B — Service account (no browser login, better for servers/CI)

1. In Cloud Console, go to **APIs & Services → Credentials → Create Credentials → Service account**.
2. Give it any name (e.g. `gsc-mcp`) and click **Done** (no project-level roles needed).
3. Open the new service account → **Keys** tab → **Add Key → Create new key → JSON**. Save the downloaded file into this project's folder, e.g. `gsc-service-account.json`.
4. Copy the service account's **email address** (looks like `gsc-mcp@your-project.iam.gserviceaccount.com`).
5. In [Google Search Console](https://search.google.com/search-console), open the property → **Settings → Users and permissions → Add user** → add the service account's email as a **Full** user. Repeat for every property you want this server to see.
6. In `.env` (absolute path, same reasoning as above):
   ```
   GSC_SERVICE_ACCOUNT_KEY_PATH=/absolute/path/to/google-search-console-mcp-server/gsc-service-account.json
   ```

---

## 3. Install and build

```bash
git clone https://github.com/wyattxmgmt/google-search-console-mcp-server.git
cd google-search-console-mcp-server
npm install
npm run build
```

(You should already have `.env` set up from section 2a or 2b above.)

---

## 4. Connect it to an MCP client

### Claude Desktop

The current Claude Desktop app manages local MCP servers under **Settings → Developer → Local MCP servers**, *not* under **Settings → Connectors** (Connectors there is for remote/hosted MCP servers reachable over HTTPS — a locally-run server like this one won't show up there).

1. Open **Settings → Developer → Local MCP servers → Edit Config**. This opens `claude_desktop_config.json` directly.
2. Add a `mcpServers` entry (merge with whatever's already in the file — don't replace it):
   ```json
   {
     "mcpServers": {
       "gsc": {
         "command": "node",
         "args": [
           "--env-file=/absolute/path/to/google-search-console-mcp-server/.env",
           "/absolute/path/to/google-search-console-mcp-server/dist/index.js"
         ]
       }
     }
   }
   ```
3. Save, then **fully quit** Claude Desktop (not just close the window — use the tray/taskbar icon) and reopen it.
4. Check **Settings → Developer → Local MCP servers** again — `gsc` should show status **running**.

   ![gsc server showing status running under Local MCP servers](docs/screenshots/03-desktop-local-mcp-servers.jpg)

### Claude Code

Copy `.mcp.json.example` to `.mcp.json` in this project and fill in the absolute path:
```json
{
  "mcpServers": {
    "gsc": {
      "command": "node",
      "args": ["--env-file=.env", "dist/index.js"],
      "cwd": "/absolute/path/to/google-search-console-mcp-server"
    }
  }
}
```
Open Claude Code in this directory — it'll prompt you to approve the project-scoped `gsc` server on first load. To make it available in every session regardless of directory, register it globally instead:
```bash
claude mcp add gsc --scope user -- node --env-file=/absolute/path/to/google-search-console-mcp-server/.env /absolute/path/to/google-search-console-mcp-server/dist/index.js
```

### Any other MCP client

The server speaks standard MCP over stdio — point your client at `node dist/index.js` with the same environment variables set (or `--env-file`), and it will work the same way.

---

## AI Overviews and AI Mode data

`query_search_analytics` takes an optional `scope`, which Google [added to the API on December 9, 2026](https://developers.google.com/search/blog/2026/12/search-console-api-ai-platforms):

| `scope` | What you get |
|---|---|
| `overall` (default) | All results, AI features included |
| `generativeAi` | Google's AI features only: clicks, impressions, and CTR |

- AI Overviews and AI Mode come back as one combined figure.
- There is no average position and no `query` dimension. Google returns an error if you group by query.
- It works with `searchType` `web`, `webMultimodal`, or `discover`, from May 18, 2026 onward.
- AI clicks are already part of `overall`. Don't add the two together.

---

## Example prompts once connected

- "List my Search Console properties"
- "What were my top 20 queries for example.com over the last 28 days?"
- "Compare clicks by device for example.com in July vs June"
- "Which pages got the most impressions in Google's AI features last month, and what was the CTR?"
- "Is https://example.com/some-page indexed? Run a URL inspection."
- "Submit https://example.com/sitemap.xml as a new sitemap"

## Troubleshooting

- **"No credentials configured"** — you need exactly one of `GSC_SERVICE_ACCOUNT_KEY_PATH` or `GSC_OAUTH_CREDENTIALS_PATH` set in `.env`.
- **"No cached OAuth token found"** — run `npm run auth` first.
- **`invalid_grant`** — the saved login expired or was revoked. If it worked for about a week first, your app is still in "Testing": click **Publish app** on the **Audience** page, then run `npm run auth` again. Tokens issued in Testing keep the 7-day limit, so publishing alone isn't enough. Then fully restart your MCP client, because a running server keeps the old token in memory.
- **Works with `npm run dev` but fails/times out when launched by Claude Desktop** — almost always relative paths in `.env`. Switch to absolute paths (see the callout in [2a](#2a-option-a--oauth-20-recommended-if-this-is-just-for-you)).
- **Empty results from `list_sites`** — the account/service-account tied to your credentials hasn't been added as a user on any property in Search Console.
- **403 errors on a specific site** — double check the exact `siteUrl` format Search Console uses for that property (e.g. `sc-domain:example.com` for domain properties vs. `https://example.com/` for URL-prefix properties) — see it via `list_sites`.
- **Google shows "app isn't verified" / blocks login** — the warning is expected for an unverified app, and you can click through it for your own use. If login is blocked entirely, the app is still in "Testing" and your account isn't listed under **Audience → Test users**.

## Development

```bash
npm run dev    # run directly with tsx, no build step
npm run build  # compile to dist/
```

## License

MIT
