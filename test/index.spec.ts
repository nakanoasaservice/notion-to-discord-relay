import { exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

function postWebhook(pathAndQuery: string, payload: unknown) {
  return exports.default.fetch(`https://example.com${pathAndQuery}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// The JSON body of the request the worker sent to Discord.
function sentBody(init: RequestInit | undefined) {
  if (typeof init?.body !== "string") throw new Error("Expected a JSON request body");
  return JSON.parse(init.body);
}

function titleProperty(content: string) {
  return {
    type: "title",
    title: [
      {
        type: "text",
        text: { content, link: null },
        annotations: {
          bold: false,
          italic: false,
          strikethrough: false,
          underline: false,
          code: false,
          color: "default",
        },
        plain_text: content,
        href: null,
      },
    ],
  };
}

const notionPayload = {
  data: {
    url: "https://example.com",
    properties: {
      name: titleProperty("Test"),
    },
  },
};

describe("Notion to Discord Relay worker", () => {
  const mockFetch = vi.spyOn(globalThis, "fetch");

  beforeEach(() => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));
  });

  afterEach(() => {
    mockFetch.mockReset();
  });

  it("forwards the Notion payload as a Discord embed", async () => {
    const response = await postWebhook("/AAAA1234/BBBB5678?title=Task%20Updated", notionPayload);

    expect(response.status).toBe(204);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, init] = mockFetch.mock.calls[0] ?? [];

    if (!(url instanceof URL)) throw new Error("Expected fetch to be called with a URL");
    expect(url.origin).toBe("https://discord.com");
    expect(url.pathname).toBe("/api/webhooks/AAAA1234/BBBB5678");
    expect(url.searchParams.get("with_components")).toBe("true");

    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
    });

    const body = sentBody(init);
    const embed = body.embeds[0];
    expect(embed.title).toBe("Task Updated");
    expect(embed.url).toBe("https://example.com");
    expect(embed.color).toBe(0x2f3437);
    expect(embed.fields).toEqual([{ name: "name", value: "Test", inline: true }]);

    expect(body.components).toEqual([
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: "Open in Notion",
            url: "https://example.com",
          },
        ],
      },
    ]);
  });

  it("omits the embed title when no title is given", async () => {
    const response = await postWebhook("/AAAA1234/BBBB5678", notionPayload);

    expect(response.status).toBe(204);

    const body = sentBody(mockFetch.mock.calls[0]?.[1]);
    expect(body.embeds[0].title).toBeUndefined();
  });

  it("caps embed fields at Discord's 25-field limit", async () => {
    const properties = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [`prop-${i}`, titleProperty(`value-${i}`)]),
    );

    const response = await postWebhook("/AAAA1234/BBBB5678", {
      data: { url: "https://example.com", properties },
    });

    expect(response.status).toBe(204);

    const body = sentBody(mockFetch.mock.calls[0]?.[1]);
    expect(body.embeds[0].fields).toHaveLength(25);
  });
});
