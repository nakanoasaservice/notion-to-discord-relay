import { render } from "hono/jsx/dom";
import { computed, effect, signal } from "hono/jsx/signal";
import type { ReadonlySignal, Signal } from "hono/jsx/signal";

type ParsedWebhook =
  | { ok: true; webhookId: string; webhookToken: string }
  | { ok: false; error: string };

type CopyState = "idle" | "copied" | "failed";

function parseWebhookUrl(input: string): ParsedWebhook {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, error: "Not a valid URL" };
  }

  if (url.hostname !== "discord.com") {
    return { ok: false, error: "Host must be discord.com" };
  }

  const match = url.pathname.match(/^\/api\/webhooks\/([^/]+)\/([^/]+)\/?$/);
  if (!match?.[1] || !match[2]) {
    return {
      ok: false,
      error: "Path must look like /api/webhooks/{WEBHOOK_ID}/{WEBHOOK_TOKEN}",
    };
  }

  return { ok: true, webhookId: match[1], webhookToken: match[2] };
}

// Reconstruct the original Discord webhook URL from our worker URL so
// opening a generated URL pre-fills the form (URL = settings page)
function getWebhookUrlFromLocation(): string {
  const [webhookId, webhookToken] = window.location.pathname.replace(/^\//, "").split("/");

  if (!webhookId || !webhookToken) return "";

  return `https://discord.com/api/webhooks/${webhookId}/${webhookToken}`;
}

function getTitleFromLocation(): string {
  return new URLSearchParams(window.location.search).get("title") ?? "";
}

// Path and query of this relay for the given form values. It is both the
// address of the settings page and, behind the origin, the URL for Notion.
function relayPath(parsed: ParsedWebhook, title: string): string {
  const path = parsed.ok ? `/${parsed.webhookId}/${parsed.webhookToken}` : "/";
  return title ? `${path}?title=${encodeURIComponent(title)}` : path;
}

function GitHubIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{ display: "block" }}
      aria-label="GitHub Repository"
    >
      <title>GitHub Repository</title>
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  );
}

function DataFlowDiagram() {
  return (
    <svg
      viewBox="0 0 640 110"
      role="img"
      aria-label="Data flow: Notion sends a webhook to this relay, which posts to Discord via a Discord webhook"
      style={{
        display: "block",
        width: "100%",
        maxWidth: "640px",
        height: "auto",
        margin: "1.5rem auto 0",
      }}
    >
      <title>Notion to this relay via Notion webhook, then to Discord via Discord webhook</title>
      <defs>
        <marker id="arrowhead" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0 0L8 4L0 8z" fill="#666" />
        </marker>
      </defs>

      {/* Notion */}
      <rect
        x="10"
        y="30"
        width="130"
        height="50"
        rx="8"
        fill="#fff"
        stroke="#37352f"
        strokeWidth="1.5"
      />
      <text x="75" y="60" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#37352f">
        Notion
      </text>

      {/* Notion webhook arrow */}
      <line
        x1="145"
        y1="55"
        x2="248"
        y2="55"
        stroke="#666"
        strokeWidth="1.5"
        markerEnd="url(#arrowhead)"
      />
      <text x="200" y="43" textAnchor="middle" fontSize="11" fill="#666">
        Notion webhook
      </text>

      {/* This relay */}
      <rect
        x="255"
        y="30"
        width="130"
        height="50"
        rx="8"
        fill="#e8f5e9"
        stroke="#2e7d32"
        strokeWidth="1.5"
      />
      <text x="320" y="55" textAnchor="middle" fontSize="15" fontWeight="bold" fill="#2e7d32">
        This relay
      </text>
      <text x="320" y="71" textAnchor="middle" fontSize="10" fill="#666">
        formats as embed
      </text>

      {/* Discord webhook arrow */}
      <line
        x1="390"
        y1="55"
        x2="493"
        y2="55"
        stroke="#666"
        strokeWidth="1.5"
        markerEnd="url(#arrowhead)"
      />
      <text x="445" y="43" textAnchor="middle" fontSize="11" fill="#666">
        Discord webhook
      </text>

      {/* Discord */}
      <rect
        x="500"
        y="30"
        width="130"
        height="50"
        rx="8"
        fill="#fff"
        stroke="#5865f2"
        strokeWidth="1.5"
      />
      <text x="565" y="60" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#5865f2">
        Discord
      </text>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>Copied</title>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>Failed to copy</title>
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>Copy URL</title>
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function GitHubLink() {
  const hovered = signal(false);

  return (
    <a
      href="https://github.com/nakanoasaservice/notion-to-discord-relay"
      target="_blank"
      rel="noreferrer"
      style={{
        display: "inline-flex",
        alignItems: "center",
        color: "#37352f",
        textDecoration: "none",
        transition: "opacity 0.2s",
        opacity: hovered.value ? 0.7 : 1,
      }}
      onMouseEnter={() => {
        hovered.value = true;
      }}
      onMouseLeave={() => {
        hovered.value = false;
      }}
    >
      <GitHubIcon />
    </a>
  );
}

function WebhookUrlField({
  webhookUrl,
  isValid,
}: {
  webhookUrl: Signal<string>;
  isValid: ReadonlySignal<boolean>;
}) {
  const inputStyle = computed(() => ({
    width: "100%",
    padding: "0.75rem",
    borderRadius: "4px",
    border: `1px solid ${isValid.value ? "#ccc" : "#d32f2f"}`,
    fontSize: "0.9rem",
    fontFamily: "monospace",
    boxSizing: "border-box",
  }));

  return (
    <div style={{ flex: "1 1 300px" }}>
      <label
        htmlFor="webhookUrl"
        style={{
          display: "block",
          marginBottom: "0.5rem",
          fontWeight: "bold",
        }}
      >
        Discord Webhook URL <span style={{ color: "red" }}>*</span>
      </label>
      <input
        type="url"
        id="webhookUrl"
        placeholder="https://discord.com/api/webhooks/.../..."
        value={webhookUrl}
        onInput={(e) => {
          if (e.currentTarget instanceof HTMLInputElement) {
            webhookUrl.value = e.currentTarget.value;
          }
        }}
        style={inputStyle}
      />
      <small
        style={{
          color: "#666",
          display: "block",
          marginTop: "0.25rem",
        }}
      >
        Channel Settings → Integrations → Webhooks
      </small>
    </div>
  );
}

function TitleField({ title }: { title: Signal<string> }) {
  return (
    <div style={{ flex: "1 1 300px" }}>
      <label
        htmlFor="title"
        style={{
          display: "block",
          marginBottom: "0.5rem",
          fontWeight: "bold",
        }}
      >
        Custom Title (Optional)
      </label>
      <textarea
        id="title"
        rows={1}
        value={title}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
          }
        }}
        onInput={(e) => {
          if (e.currentTarget instanceof HTMLTextAreaElement) {
            // Pasted text can contain newlines. Write the result back too:
            // the signal does not update the field when its value is unchanged.
            const singleLine = e.currentTarget.value.replace(/\n/g, "");
            e.currentTarget.value = singleLine;
            title.value = singleLine;
          }
        }}
        placeholder="e.g. Task Updated"
        style={{
          width: "100%",
          padding: "0.75rem",
          borderRadius: "4px",
          border: "1px solid #ccc",
          fontSize: "1rem",
          boxSizing: "border-box",
          resize: "none",
          overflowWrap: "break-word",
          wordBreak: "break-word",
          whiteSpace: "pre-wrap",
          fieldSizing: "content",
        }}
      />
      <small
        style={{
          color: "#666",
          display: "block",
          marginTop: "0.25rem",
        }}
      >
        A title to display at the top of the Discord embed.
      </small>
    </div>
  );
}

// The only part of the output that swaps elements, so it is the only
// component that re-renders. Everything else is bound to signals.
function CopyStateIcon({ copyState }: { copyState: ReadonlySignal<CopyState> }) {
  if (copyState.value === "copied") return <CheckIcon />;
  if (copyState.value === "failed") return <CrossIcon />;
  return <CopyIcon />;
}

function GeneratedUrl({
  parsed,
  title,
  isValid,
}: {
  parsed: ReadonlySignal<ParsedWebhook>;
  title: ReadonlySignal<string>;
  isValid: ReadonlySignal<boolean>;
}) {
  const copyState = signal<CopyState>("idle");
  const generatedUrl = computed(() =>
    parsed.value.ok ? window.location.origin + relayPath(parsed.value, title.value) : "",
  );
  // What the output box shows: the URL for Notion, or why there is none yet.
  // An invalid URL that still counts as valid is the empty input.
  const outputText = computed(() => {
    if (parsed.value.ok) return generatedUrl.value;
    return isValid.value ? "Please paste your Discord webhook URL" : parsed.value.error;
  });
  const cannotCopy = computed(() => !parsed.value.ok);

  const labelStyle = computed(() => ({
    display: "block",
    marginBottom: "0.5rem",
    fontWeight: "bold",
    color: isValid.value ? "#2e7d32" : "#d32f2f",
  }));
  const labelText = computed(() => (isValid.value ? "Your Webhook URL" : "Invalid Webhook URL"));
  const outputStyle = computed(() => ({
    flex: "1 1 0",
    minWidth: "0",
    display: "flex",
    alignItems: "center",
    padding: "0.75rem 0.875rem",
    backgroundColor: "#fff",
    borderRadius: "6px",
    fontSize: "0.9rem",
    wordBreak: "break-all",
    border: "1px solid #ddd",
    fontFamily: "monospace",
    minHeight: "2.75rem",
    color: cannotCopy.value ? "#999" : "#333",
    cursor: cannotCopy.value ? "not-allowed" : "pointer",
    boxSizing: "border-box",
    textAlign: "left",
    appearance: "none",
  }));
  const copyButtonStyle = computed(() => ({
    padding: "0.75rem",
    backgroundColor: cannotCopy.value
      ? "#a5d6a7"
      : copyState.value === "failed"
        ? "#d32f2f"
        : "#2e7d32",
    color: "white",
    border: "none",
    borderRadius: "4px",
    cursor: cannotCopy.value ? "not-allowed" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "44px",
    width: "44px",
  }));
  const copyButtonLabel = computed(() =>
    copyState.value === "copied"
      ? "Copied"
      : copyState.value === "failed"
        ? "Failed to copy"
        : "Copy URL",
  );

  // Show the copy result for a moment, then go back to the copy icon. The
  // timer is cleared when the state changes again or the component unmounts.
  effect(() => {
    const state = copyState.value;
    const timer =
      state === "idle"
        ? undefined
        : window.setTimeout(
            () => {
              copyState.value = "idle";
            },
            state === "copied" ? 1500 : 2000,
          );
    return () => window.clearTimeout(timer);
  });

  const copyToClipboard = async () => {
    if (!generatedUrl.value) return;
    try {
      await navigator.clipboard.writeText(generatedUrl.value);
      copyState.value = "copied";
    } catch (err) {
      console.error("Failed to copy:", err);
      copyState.value = "failed";
    }
  };

  return (
    <div style={{ marginTop: "2rem" }}>
      {/* Not a <label>: the output is a pair of buttons, not a form field. */}
      <div id="generatedUrlLabel" style={labelStyle}>
        {labelText}
      </div>
      <div
        role="group"
        aria-labelledby="generatedUrlLabel"
        style={{
          display: "flex",
          gap: "0.5rem",
        }}
      >
        <button
          type="button"
          onClick={copyToClipboard}
          disabled={cannotCopy}
          aria-label="Copy Webhook URL"
          style={outputStyle}
        >
          {outputText}
        </button>
        <button
          type="button"
          onClick={copyToClipboard}
          disabled={cannotCopy}
          style={copyButtonStyle}
          aria-label={copyButtonLabel}
        >
          <CopyStateIcon copyState={copyState} />
        </button>
      </div>
    </div>
  );
}

function App() {
  // The form values. Components bind these signals (and values computed from
  // them) straight to DOM properties, so typing updates only those properties
  // and no component re-renders.
  const webhookUrl = signal(getWebhookUrlFromLocation());
  const title = signal(getTitleFromLocation());
  const parsed = computed(() => parseWebhookUrl(webhookUrl.value));
  const isValid = computed(() => webhookUrl.value === "" || parsed.value.ok);

  // Keep the address bar in sync with the form values.
  effect(() => {
    const newUrl = relayPath(parsed.value, title.value);
    if (window.location.pathname + window.location.search !== newUrl) {
      window.history.replaceState(null, "", newUrl);
    }
  });

  // Follow URL changes made by the browser (back/forward).
  const onPopState = () => {
    webhookUrl.value = getWebhookUrlFromLocation();
    title.value = getTitleFromLocation();
  };
  effect(() => {
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  });

  return (
    <div
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        maxWidth: "800px",
        margin: "0 auto",
        padding: "2rem",
        color: "#37352f",
      }}
    >
      <header style={{ marginBottom: "2rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>Notion to Discord Relay</h1>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "1rem",
            marginBottom: "1rem",
          }}
        >
          <GitHubLink />
          <a
            href="https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fnakanoasaservice%2Fnotion-to-discord-relay"
            target="_blank"
            rel="noreferrer"
            style={{ display: "inline-block" }}
          >
            <img
              src="https://deploy.workers.cloudflare.com/button"
              alt="Deploy to Cloudflare Workers"
              style={{
                height: "32px",
                width: "auto",
                border: "none",
              }}
            />
          </a>
        </div>
        <p
          style={{
            fontSize: "0.9rem",
            color: "#666",
            marginBottom: "0.5rem",
          }}
        >
          👆 Click to deploy your own private instance to Cloudflare Workers instantly.
        </p>
        <p style={{ fontSize: "1.2rem", color: "#666" }}>
          Automatically forward Notion webhook events to Discord channels with beautifully formatted
          embeds.
        </p>
      </header>

      <main>
        <aside
          style={{
            marginBottom: "3rem",
            padding: "1rem 1.25rem",
            backgroundColor: "#eef3fd",
            border: "1px solid #c9d8f5",
            borderRadius: "8px",
          }}
        >
          <strong>💡 Don't want to manage a Webhook URL?</strong>
          <p style={{ margin: "0.5rem 0 0" }}>
            Try our sister project{" "}
            <a
              href="https://notion-to-discord-bot.naas.workers.dev/"
              target="_blank"
              rel="noreferrer"
              style={{ color: "#0066cc", textDecoration: "none", fontWeight: "bold" }}
            >
              Notion to Discord Bot
            </a>
            . It posts to Discord through a bot, so you only need a channel ID — no webhook to
            create and no secret token in the URL.
          </p>
        </aside>
        <section style={{ marginBottom: "3rem" }}>
          <h2 style={{ borderBottom: "1px solid #eee", paddingBottom: "0.5rem" }}>How it works</h2>
          <p>
            This relay sits between Notion and Discord. When you configure a webhook in Notion
            (e.g., from a database automation), it sends data to this worker, which formats it as an
            embed and posts it to your Discord channel using the channel's incoming webhook.
          </p>
          <DataFlowDiagram />
        </section>

        <section style={{ marginBottom: "3rem" }}>
          <h2 style={{ borderBottom: "1px solid #eee", paddingBottom: "0.5rem" }}>Setup Guide</h2>
          <ol style={{ paddingLeft: "1.5rem" }}>
            <li style={{ marginBottom: "0.5rem" }}>
              <strong>Create a Discord webhook:</strong> In Discord, open your server's{" "}
              <em>Channel Settings</em> → <em>Integrations</em> → <em>Webhooks</em> →{" "}
              <em>New Webhook</em>, give it a name, and copy the webhook URL.
            </li>
            <li style={{ marginBottom: "0.5rem" }}>
              <strong>Generate your URL:</strong> Paste the webhook URL into the form below and
              optionally set an embed title.
            </li>
            <li style={{ marginBottom: "0.5rem" }}>
              <strong>Copy the generated URL:</strong> It contains your webhook credentials, so
              treat it as secret — just like the webhook URL itself.
            </li>
            <li style={{ marginBottom: "0.5rem" }}>
              <strong>Configure Notion:</strong> In your Notion database, go to Settings →
              Automations → New action → Send webhook, and paste the generated URL.
            </li>
          </ol>
        </section>

        <section
          style={{
            backgroundColor: "#f7f7f5",
            padding: "2rem",
            borderRadius: "8px",
            border: "1px solid #e0e0e0",
          }}
        >
          <h2
            style={{
              marginTop: 0,
              borderBottom: "1px solid #e0e0e0",
              paddingBottom: "0.5rem",
              marginBottom: "1.5rem",
            }}
          >
            Webhook URL Generator
          </h2>

          <div
            style={{
              display: "flex",
              gap: "1.5rem",
              flexWrap: "wrap",
              marginBottom: "1.5rem",
            }}
          >
            <WebhookUrlField webhookUrl={webhookUrl} isValid={isValid} />
            <TitleField title={title} />
          </div>

          <GeneratedUrl parsed={parsed} title={title} isValid={isValid} />
        </section>
      </main>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");
render(<App />, root);
