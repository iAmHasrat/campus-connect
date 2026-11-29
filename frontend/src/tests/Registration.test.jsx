import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";
import api from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import Login from "../pages/Login";
import Register from "../pages/Register";

vi.mock("../api/client", () => ({ default: { post: vi.fn(), get: vi.fn() } }));

test("registration sends the student directly to password sign-in", async () => {
  api.post.mockResolvedValueOnce({ data: { verification_required: false } });
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  fireEvent.change(screen.getByPlaceholderText("Your full name"), { target: { value: "New Student" } });
  fireEvent.change(screen.getByPlaceholderText("Choose a username"), { target: { value: "new_student" } });
  fireEvent.change(screen.getByPlaceholderText("student@thapar.edu"), { target: { value: "New.Student@THAPAR.EDU" } });
  fireEvent.change(screen.getByPlaceholderText("Create a secure password"), { target: { value: "CampusTestPassword123!" } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText("Account created. Sign in with your email and password.")).toBeInTheDocument();
  expect(screen.getByDisplayValue("new.student@thapar.edu")).toBeInTheDocument();
  expect(api.post).toHaveBeenCalledOnce();
  expect(api.post).toHaveBeenCalledWith("/auth/register", {
    full_name: "New Student",
    username: "new_student",
    email: "new.student@thapar.edu",
    password: "CampusTestPassword123!",
  });
});
