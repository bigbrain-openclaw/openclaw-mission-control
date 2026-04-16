import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { GatewayForm } from "./GatewayForm";

describe("GatewayForm", () => {
  it("explains that workspace root is a parent directory, not a single agent workspace", () => {
    render(
      <GatewayForm
        name="Primary gateway"
        gatewayUrl="ws://localhost:18789"
        gatewayToken=""
        disableDevicePairing={false}
        workspaceRoot="~/.openclaw"
        allowInsecureTls={false}
        gatewayUrlError={null}
        gatewayCheckStatus="idle"
        gatewayCheckMessage={null}
        errorMessage={null}
        isLoading={false}
        canSubmit
        workspaceRootPlaceholder="~/.openclaw"
        gatewayTokenPlaceholder="Bearer token"
        cancelLabel="Cancel"
        submitLabel="Create gateway"
        submitBusyLabel="Creating…"
        onSubmit={(event) => event.preventDefault()}
        onCancel={vi.fn()}
        onNameChange={vi.fn()}
        onGatewayUrlChange={vi.fn()}
        onGatewayTokenChange={vi.fn()}
        onDisableDevicePairingChange={vi.fn()}
        onWorkspaceRootChange={vi.fn()}
        onAllowInsecureTlsChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/Parent directory only/i)).toBeInTheDocument();
    expect(screen.getByText(/workspace-assistant/i)).toBeInTheDocument();
    expect(screen.getByText(/workspace-gateway-<id>/i)).toBeInTheDocument();
  });
});
