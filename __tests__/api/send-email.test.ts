// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Nodemailer is replaced so no real email is ever sent; the spies capture
// what the route would have handed to Gmail SMTP.
const { sendMail, createTransport } = vi.hoisted(() => {
  const sendMail = vi.fn();
  const createTransport = vi.fn(() => ({ sendMail }));
  return { sendMail, createTransport };
});
vi.mock("nodemailer", () => ({ default: { createTransport } }));

import { GET, POST } from "@/app/api/send-email/route";

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const validBody = {
  name: "Alice",
  email: "alice@example.com",
  subject: "Inquiry",
  message: "Hello there",
  website: "",
  turnstileToken: "token-from-widget",
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  );

// Stands in for Cloudflare's siteverify endpoint.
// Answers like the real API: the token was solved on webequate.com for the
// contact form's action.
const stubCloudflare = (
  success: boolean,
  solved: { hostname?: string; action?: string } = {}
) => {
  const spy = vi.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        success,
        hostname: solved.hostname ?? "webequate.com",
        action: solved.action ?? "contact",
      }),
  });
  vi.stubGlobal("fetch", spy);
  return spy;
};

beforeEach(() => {
  vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://webequate.com");
  vi.stubEnv("GMAIL_USER", "sender@gmail.com");
  vi.stubEnv("GMAIL_APP_PASS", "app-pass");
  vi.stubEnv("EMAIL_FROM", "site@webequate.com");
  vi.stubEnv("EMAIL_TO", "owner@webequate.com");
  vi.stubEnv("EMAIL_CC", "cc@webequate.com");
  sendMail.mockResolvedValue({ messageId: "abc" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  sendMail.mockReset();
  createTransport.mockClear();
});

describe("GET /api/send-email", () => {
  it("responds to the health check", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, route: "send-email" });
  });
});

describe("POST /api/send-email", () => {
  // ── happy path ────────────────────────────────────────────────────────────
  it("verifies the bot check and sends the email for a valid submission", async () => {
    const cloudflare = stubCloudflare(true);

    const res = await post(validBody, { "CF-Connecting-IP": "203.0.113.7" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ message: "Email sent successfully!" });

    expect(cloudflare).toHaveBeenCalledTimes(1);
    const [url, init] = cloudflare.mock.calls[0];
    expect(url).toBe(SITEVERIFY_URL);
    const params = init.body as URLSearchParams;
    expect(params.get("secret")).toBe("test-secret");
    expect(params.get("response")).toBe("token-from-widget");
    expect(params.get("remoteip")).toBe("203.0.113.7");

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: "sender@gmail.com", pass: "app-pass" },
      })
    );
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.from).toBe("site@webequate.com");
    expect(mail.to).toBe("owner@webequate.com");
    expect(mail.cc).toBe("cc@webequate.com");
    expect(mail.subject).toBe("Website Inquiry: Inquiry");
    expect(mail.text).toContain("Alice");
    expect(mail.text).toContain("alice@example.com");
    expect(mail.text).toContain("Hello there");
    expect(mail.html).toContain("Hello there");
  });

  it("escapes HTML from the visitor before putting it in the email body", async () => {
    stubCloudflare(true);

    await post({ ...validBody, message: '<script>alert("x")</script>' });

    const mail = sendMail.mock.calls[0][0];
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
  });

  // ── Turnstile ─────────────────────────────────────────────────────────────
  it("rejects a submission without a Turnstile token and sends nothing", async () => {
    const cloudflare = stubCloudflare(true);
    const { turnstileToken: _omit, ...noToken } = validBody;

    const res = await post(noToken);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Bot verification failed" });
    expect(cloudflare).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects a submission Cloudflare does not verify and sends nothing", async () => {
    stubCloudflare(false);

    const res = await post(validBody);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Bot verification failed" });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects a token solved on a different site and sends nothing", async () => {
    stubCloudflare(true, { hostname: "some-other-site.com" });

    const res = await post(validBody, { Host: "webequate.com" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Bot verification failed" });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects a token issued for a different action and sends nothing", async () => {
    stubCloudflare(true, { action: "login" });

    const res = await post(validBody);

    expect(res.status).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("rejects every submission when TURNSTILE_SECRET_KEY is not configured", async () => {
    // Guards the deployment requirement: without the secret, no visitor can
    // get a message through, so this must be set in production.
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    const cloudflare = stubCloudflare(true);

    const res = await post(validBody);

    expect(res.status).toBe(400);
    expect(cloudflare).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  // ── honeypot ──────────────────────────────────────────────────────────────
  it("pretends to succeed for bots that fill the honeypot, but sends nothing", async () => {
    const cloudflare = stubCloudflare(true);

    const res = await post({ ...validBody, website: "http://spam.example" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ message: "Email sent successfully!" });
    expect(cloudflare).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  // ── validation ────────────────────────────────────────────────────────────
  it.each([
    ["name", { name: "  " }, "Name is required"],
    ["email", { email: "not-an-email" }, "Valid email is required"],
    ["subject", { subject: "" }, "Subject is required"],
    ["message", { message: "" }, "Message is required"],
  ])("rejects a missing or invalid %s", async (_field, override, error) => {
    stubCloudflare(true);

    const res = await post({ ...validBody, ...override });

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.message).toBe("Validation failed");
    expect(json.errors).toContain(error);
    expect(sendMail).not.toHaveBeenCalled();
  });

  // ── delivery failures ─────────────────────────────────────────────────────
  it("returns a generic 500 in production when Gmail rejects the send", async () => {
    vi.stubEnv("NODE_ENV", "production");
    stubCloudflare(true);
    sendMail.mockRejectedValue(new Error("Invalid login: 535 bad credentials"));

    const res = await post(validBody);

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.message).toBe("Error sending email.");
    expect(json.error).toBeUndefined();
  });

  it("includes the underlying error in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    stubCloudflare(true);
    sendMail.mockRejectedValue(new Error("Invalid login: 535 bad credentials"));

    const res = await post(validBody);

    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Invalid login: 535 bad credentials");
  });

  it("fails with 500 when Gmail credentials are not configured", async () => {
    vi.stubEnv("GMAIL_APP_PASS", "");
    stubCloudflare(true);

    const res = await post(validBody);

    expect(res.status).toBe(500);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
