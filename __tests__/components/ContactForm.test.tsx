import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ContactForm, { BOT_CHECK_TIMEOUT_MS } from "@/components/ContactForm";
import { REPORT_DELAY_MS } from "@/hooks/useBotCheckFailureReport";
import {
  TURNSTILE_TEST_TOKEN,
  resetSpy,
} from "@/__tests__/mocks/react-turnstile";

// The real Turnstile widget needs Cloudflare's script, which never loads in
// jsdom. Swap in a stub that lets each test decide when the bot check passes.
vi.mock(
  "@marsidev/react-turnstile",
  () => import("@/__tests__/mocks/react-turnstile")
);

type User = ReturnType<typeof userEvent.setup>;

const mockFetch = (ok: boolean, message: string) =>
  vi.fn().mockResolvedValue({
    ok,
    json: () => Promise.resolve({ message }),
  });

const fillForm = async (user: User) => {
  await user.type(screen.getByLabelText("Full Name"), "Alice");
  await user.type(screen.getByLabelText("Email"), "alice@example.com");
  await user.type(screen.getByLabelText("Subject"), "Inquiry");
  await user.type(screen.getByLabelText("Message"), "Hello there");
};

const passBotCheck = (user: User) =>
  user.click(screen.getByRole("button", { name: "Simulate bot check pass" }));

const sendButton = () => screen.getByRole("button", { name: "Send Message" });

const fillAndSubmit = async (user: User) => {
  await fillForm(user);
  await passBotCheck(user);
  await user.click(sendButton());
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetSpy.mockClear();
});

describe("ContactForm", () => {
  // ── field rendering ───────────────────────────────────────────────────────
  it("renders all visible form fields", () => {
    render(<ContactForm />);
    expect(screen.getByLabelText("Full Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Subject")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toBeInTheDocument();
  });

  it("renders the submit button", () => {
    render(<ContactForm />);
    expect(sendButton()).toBeInTheDocument();
  });

  // ── input state ───────────────────────────────────────────────────────────
  it("updates the name field on input", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    const input = screen.getByLabelText("Full Name") as HTMLInputElement;
    await user.type(input, "Alice");
    expect(input.value).toBe("Alice");
  });

  it("updates the email field on input", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    const input = screen.getByLabelText("Email") as HTMLInputElement;
    await user.type(input, "alice@example.com");
    expect(input.value).toBe("alice@example.com");
  });

  it("updates the message field on input", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    const textarea = screen.getByLabelText("Message") as HTMLTextAreaElement;
    await user.type(textarea, "Hello there");
    expect(textarea.value).toBe("Hello there");
  });

  // ── Turnstile bot check ───────────────────────────────────────────────────
  it("keeps the submit button disabled until the bot check passes", async () => {
    const user = userEvent.setup();
    const spy = mockFetch(true, "OK");
    vi.stubGlobal("fetch", spy);

    render(<ContactForm />);
    await fillForm(user);
    expect(sendButton()).toBeDisabled();

    await user.click(sendButton());
    expect(spy).not.toHaveBeenCalled();

    await passBotCheck(user);
    expect(sendButton()).toBeEnabled();
  });

  it("disables the submit button again when the bot check expires", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    await passBotCheck(user);
    expect(sendButton()).toBeEnabled();

    await user.click(
      screen.getByRole("button", { name: "Simulate bot check expiry" })
    );
    expect(sendButton()).toBeDisabled();
  });

  // ── loading state ─────────────────────────────────────────────────────────
  it("disables the button and shows Sending… while submitting", async () => {
    const user = userEvent.setup();
    let resolveJson!: (v: unknown) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          new Promise((r) => {
            resolveJson = r;
          }),
      })
    );

    render(<ContactForm />);
    await fillAndSubmit(user);

    expect(sendButton()).toBeDisabled();
    expect(screen.getByText("Sending...")).toBeInTheDocument();

    resolveJson({ message: "Sent" });
    await screen.findByText("Sent");
  });

  // ── successful submission ─────────────────────────────────────────────────
  it("shows success message and resets form on successful submission", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", mockFetch(true, "Email sent successfully!"));

    render(<ContactForm />);
    await fillAndSubmit(user);

    expect(
      await screen.findByText("Email sent successfully!")
    ).toBeInTheDocument();
    expect((screen.getByLabelText("Full Name") as HTMLInputElement).value).toBe(
      ""
    );
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Subject") as HTMLInputElement).value).toBe(
      ""
    );
    expect(
      (screen.getByLabelText("Message") as HTMLTextAreaElement).value
    ).toBe("");
  });

  it("requires a fresh bot check before sending again", async () => {
    // Turnstile tokens are single-use, so the form resets the widget after
    // every submission and the button stays disabled until it passes again.
    const user = userEvent.setup();
    vi.stubGlobal("fetch", mockFetch(true, "Done"));

    render(<ContactForm />);
    await fillAndSubmit(user);
    await screen.findByText("Done");

    expect(resetSpy).toHaveBeenCalledTimes(1);
    expect(sendButton()).toBeDisabled();

    await passBotCheck(user);
    expect(sendButton()).toBeEnabled();
  });

  // ── API error response ────────────────────────────────────────────────────
  it("shows error message from API and preserves form data on failure", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", mockFetch(false, "Bot verification failed"));

    render(<ContactForm />);
    await fillAndSubmit(user);

    expect(
      await screen.findByText("Bot verification failed")
    ).toBeInTheDocument();
    expect((screen.getByLabelText("Full Name") as HTMLInputElement).value).toBe(
      "Alice"
    );
    expect(
      (screen.getByLabelText("Message") as HTMLTextAreaElement).value
    ).toBe("Hello there");
    expect(resetSpy).toHaveBeenCalledTimes(1);
  });

  // ── network error ─────────────────────────────────────────────────────────
  it("shows fallback error message on network failure", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network down"))
    );

    render(<ContactForm />);
    await fillAndSubmit(user);

    expect(
      await screen.findByText("Error sending email. Please try again.")
    ).toBeInTheDocument();
  });

  // ── fetch payload ─────────────────────────────────────────────────────────
  it("posts the form fields, empty honeypot and Turnstile token as JSON", async () => {
    const user = userEvent.setup();
    const spy = mockFetch(true, "OK");
    vi.stubGlobal("fetch", spy);

    render(<ContactForm />);
    await fillAndSubmit(user);
    await screen.findByText("OK");

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("/api/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice@example.com",
        subject: "Inquiry",
        message: "Hello there",
        website: "",
        turnstileToken: TURNSTILE_TEST_TOKEN,
      }),
    });
  });
});

// ── spam check failures ────────────────────────────────────────────────────
// Fake timers drive the 20s "stuck" watchdog and the report delay.
describe("ContactForm when the spam check fails", () => {
  const setupWithTimers = () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  };

  const advance = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });

  const click = (user: User, name: string) =>
    user.click(screen.getByRole("button", { name }));

  const reportCalls = (spy: ReturnType<typeof vi.fn>) =>
    spy.mock.calls.filter(([url]) => url === "/api/bot-check-failure");

  const stubReportFetch = () => {
    const spy = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ok: true }),
    });
    vi.stubGlobal("fetch", spy);
    return spy;
  };

  it("shows an explanation and a Try again button when Turnstile reports an error", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await click(user, "Simulate bot check error");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't complete the spam check"
    );
    expect(
      screen.getByRole("button", { name: "Try again" })
    ).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it("shows the explanation when Cloudflare's script fails to load", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    await click(user, "Simulate script load failure");

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("Try again clears the explanation and lets the visitor pass the check", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);
    await click(user, "Simulate bot check error");

    await click(user, "Try again");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await passBotCheck(user);
    expect(sendButton()).toBeEnabled();
  });

  it("treats a check that never answers as failed after the timeout", async () => {
    setupWithTimers();
    render(<ContactForm />);

    await advance(BOT_CHECK_TIMEOUT_MS - 1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await advance(1);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("does not time out once the check has passed", async () => {
    const user = setupWithTimers();
    render(<ContactForm />);
    await passBotCheck(user);

    await advance(BOT_CHECK_TIMEOUT_MS * 2);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(sendButton()).toBeEnabled();
  });

  it("does not time out while the visitor is being shown an interactive check", async () => {
    const user = setupWithTimers();
    render(<ContactForm />);
    await click(user, "Simulate interactive check shown");

    await advance(BOT_CHECK_TIMEOUT_MS * 2);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("reports the failure with the visitor's name and email, but not their message", async () => {
    const user = setupWithTimers();
    const spy = stubReportFetch();
    render(<ContactForm />);

    await click(user, "Simulate bot check error");
    await fillForm(user);
    expect(reportCalls(spy)).toHaveLength(0); // waits for a pause in typing

    await advance(REPORT_DELAY_MS);

    const calls = reportCalls(spy);
    expect(calls).toHaveLength(1);
    const [, init] = calls[0];
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    const body = JSON.parse(init.body);
    expect(body).toEqual({
      errorCode: "110200",
      name: "Alice",
      email: "alice@example.com",
      website: "",
      page: "/",
    });
    expect(init.body).not.toContain("Hello there");
  });

  it("does not report a failure if the visitor never starts filling in the form", async () => {
    const user = setupWithTimers();
    const spy = stubReportFetch();
    render(<ContactForm />);

    await click(user, "Simulate bot check error");
    await advance(REPORT_DELAY_MS * 10);

    expect(reportCalls(spy)).toHaveLength(0);
  });

  it("does not report if the check recovers before the report is sent", async () => {
    const user = setupWithTimers();
    const spy = stubReportFetch();
    render(<ContactForm />);

    await click(user, "Simulate bot check error");
    await user.type(screen.getByLabelText("Full Name"), "Alice");
    await click(user, "Try again");
    await passBotCheck(user);
    await advance(REPORT_DELAY_MS * 10);

    expect(reportCalls(spy)).toHaveLength(0);
  });

  it("reports at most once per page load", async () => {
    const user = setupWithTimers();
    const spy = stubReportFetch();
    render(<ContactForm />);

    await click(user, "Simulate bot check error");
    await user.type(screen.getByLabelText("Full Name"), "Alice");
    await advance(REPORT_DELAY_MS);

    await click(user, "Try again");
    await click(user, "Simulate bot check error");
    await user.type(screen.getByLabelText("Email"), "alice@example.com");
    await advance(REPORT_DELAY_MS);

    expect(reportCalls(spy)).toHaveLength(1);
  });

  it("sends the report straight away if the visitor leaves the page first", async () => {
    const user = setupWithTimers();
    const spy = stubReportFetch();
    render(<ContactForm />);

    await click(user, "Simulate bot check error");
    await user.type(screen.getByLabelText("Email"), "alice@example.com");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });

    expect(reportCalls(spy)).toHaveLength(1);
  });
});
