import { describe, expect, it } from "vitest";

import { buildReturnBackUrl } from "@/auth/returnBackUrl";

describe("buildReturnBackUrl", () => {
  it("uses the actual request URL origin", () => {
    const request = new Request(
      "https://mission-control.example.com/boards/123?tab=activity#top",
      {
        headers: {
          "x-forwarded-host": "evil.example.com",
          "x-forwarded-proto": "https",
        },
      },
    );

    expect(buildReturnBackUrl(request)).toBe(
      "https://mission-control.example.com/boards/123?tab=activity#top",
    );
  });

  it("preserves relative location parts from the request URL", () => {
    const request = new Request("http://localhost:3000/onboarding?step=auth");

    expect(buildReturnBackUrl(request)).toBe(
      "http://localhost:3000/onboarding?step=auth",
    );
  });
});
