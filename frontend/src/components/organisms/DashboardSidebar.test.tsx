import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { DashboardSidebar } from "./DashboardSidebar";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.PropsWithChildren<{ href: string }>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("@/auth/clerk", () => ({
  useAuth: () => ({ isSignedIn: true }),
}));

vi.mock("@/lib/use-organization-membership", () => ({
  useOrganizationMembership: () => ({ isAdmin: true }),
}));

vi.mock("@/api/generated/default/default", () => ({
  useHealthzHealthzGet: () => ({
    data: {
      data: {
        ok: true,
      },
    },
    isError: false,
  }),
}));

vi.mock("@/api/generated/health/health", () => ({
  useGetStartupHealthApiV1StartupHealthGet: () => ({
    data: {
      data: {
        bounded_status: "stale_operator_aid",
        freshness_summary: "Stale operator aid, 30m old",
        operator_guidance: "Reopen source artifacts first",
      },
    },
  }),
}));

describe("DashboardSidebar", () => {
  it("shows roadmap and governance links plus the startup-health operator signal", () => {
    render(<DashboardSidebar />);

    expect(screen.getByRole("link", { name: /roadmap queue/i })).toHaveAttribute(
      "href",
      "/roadmap-queue",
    );
    expect(
      screen.getByRole("link", { name: /startup health/i }),
    ).toHaveAttribute("href", "/startup-health");
    expect(
      screen.getByRole("link", { name: /protocol coverage/i }),
    ).toHaveAttribute("href", "/protocol-health");
    expect(
      screen.getByRole("link", { name: /memory review/i }),
    ).toHaveAttribute("href", "/memory-review");
    expect(screen.getByText(/stale operator aid, 30m old/i)).toBeInTheDocument();
    expect(screen.getByText("Stale aid")).toBeInTheDocument();
    expect(screen.getByText(/all systems operational/i)).toBeInTheDocument();
  });
});
