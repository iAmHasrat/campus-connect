import { afterEach, expect, it } from "vitest";
import api from "../api/client";

afterEach(() => {
  localStorage.removeItem("campus_connect_token");
});

it("uses the explicit admin token for role checks even with a saved student session", async () => {
  localStorage.setItem("campus_connect_token", "student-session");
  const adapter = async (config) => ({ data: config.headers.get("Authorization") });

  const roleCheck = await api.get("/users/me", {
    headers: { Authorization: "Bearer admin-session" },
    adapter,
  });
  const currentSession = await api.get("/users/me", { adapter });

  expect(roleCheck.data).toBe("Bearer admin-session");
  expect(currentSession.data).toBe("Bearer student-session");
});
