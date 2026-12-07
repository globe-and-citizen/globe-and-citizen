import { beforeEach, describe, expect, it, vi } from "vitest";
import { WalletApiError } from "@/models/Wallet";
import { fetchWithAuth } from "./auth";
import { requestWalletChallenge } from "./wallet";

vi.mock("./auth", () => ({
  fetchWithAuth: vi.fn(),
  interceptorFetch: vi.fn(),
}));

const ADDRESS = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";

function respondWith(status: number, body: object, statusText = "") {
  vi.mocked(fetchWithAuth).mockResolvedValue(
    new Response(JSON.stringify(body), { status, statusText }),
  );
}

async function challengeError(): Promise<WalletApiError> {
  return requestWalletChallenge(ADDRESS).then(
    () => expect.fail("the request should fail"),
    (error: WalletApiError) => error,
  );
}

describe("wallet API errors", () => {
  beforeEach(() => {
    vi.mocked(fetchWithAuth).mockReset();
  });

  it("uses the error the API sends", async () => {
    respondWith(400, { error: "challenge expired" }, "Bad Request");

    const error = await challengeError();

    expect(error).toBeInstanceOf(WalletApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe("challenge expired");
  });

  it("uses the auth middleware's reason, sent as data", async () => {
    respondWith(401, { data: "Invalid or expired token" }, "Unauthorized");

    const error = await challengeError();

    expect(error.status).toBe(401);
    expect(error.message).toBe("Invalid or expired token");
  });

  it("falls back to the status text when the body names no reason", async () => {
    respondWith(500, {}, "Internal Server Error");

    const error = await challengeError();

    expect(error.message).toBe("Internal Server Error");
  });
});
