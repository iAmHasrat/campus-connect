import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState(location.state?.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      const token =
        response.data.access_token ||
        response.data.token;

      if (!token) {
        throw new Error("No authentication token received.");
      }

      await login(token);

      try {
        const me = await api.get("/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (me.data?.role === "admin" || me.data?.role === "administrator") {
          navigate("/admin");
          return;
        }
      } catch {
        // Fallback to student dashboard
      }

      navigate("/");
    } catch (err) {
      const rawDetail = err.response?.data?.detail;
      const message =
        typeof rawDetail === "string"
          ? rawDetail
          : (rawDetail?.[0]?.msg || (err.response ? "Unable to sign in." : "Unable to reach the sign-in service. Please try again."));

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <div className="grid min-h-screen lg:grid-cols-2">

        {/* Left visual panel */}
        <div className="relative hidden overflow-hidden bg-slate-950 lg:flex">
          <div className="absolute inset-0">
            <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
            <div className="absolute right-[-180px] top-20 h-[500px] w-[500px] rounded-full border border-white/10" />
            <div className="absolute bottom-[-180px] left-20 h-[450px] w-[450px] rounded-full bg-white/[0.025]" />
          </div>

          <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-16">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-950">
                  <span className="text-lg font-bold">C</span>
                </div>

                <span className="text-lg font-bold text-white">
                  Campus Connect
                </span>
              </div>
            </div>

            <div className="max-w-xl">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                Your campus, connected.
              </p>

              <h1 className="text-5xl font-bold leading-[1.08] tracking-tight text-white xl:text-6xl">
                One place for your entire campus life.
              </h1>

              <p className="mt-6 max-w-lg text-base leading-7 text-slate-400">
                Connect with people, discover opportunities, find events and
                build your campus network—all from one place.
              </p>

              <div className="mt-8 flex items-center gap-6 text-sm text-slate-500">
                <span>Connect</span>
                <span className="h-1 w-1 rounded-full bg-slate-600" />
                <span>Discover</span>
                <span className="h-1 w-1 rounded-full bg-slate-600" />
                <span>Grow</span>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              Campus Connect · Student Network
            </p>
          </div>
        </div>

        {/* Login panel */}
        <div className="flex items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-md">

            {/* Mobile logo */}
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white">
                <span className="text-lg font-bold">C</span>
              </div>

              <span className="text-lg font-bold">
                Campus Connect
              </span>
            </div>

            <div className="mb-8">
              <div className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 uppercase tracking-wider mb-2">
                Student Portal
              </div>

              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
                Sign in to your account
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Continue where you left off and stay connected with your
                campus community.
              </p>
            </div>

            {location.state?.message && !error && (
              <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <span>{location.state.message}</span>
              </div>
            )}

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                <p>{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Email */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Email address
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>

                  <button
                    type="button"
                    className="text-xs font-semibold text-slate-500 hover:text-slate-950"
                  >
                    Forgot password?
                  </button>
                </div>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-12 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}

                {!loading && (
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>

            <div className="my-8 flex items-center gap-4">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">OR</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <p className="text-center text-sm text-slate-500">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-slate-950 hover:underline"
              >
                Create one
              </Link>
            </p>

            <div className="mt-8 border-t border-slate-100 pt-6 text-center space-y-2.5">
              <p className="text-xs text-slate-500">
                Institutional Administrator?{" "}
                <Link
                  to="/admin/login"
                  className="font-semibold text-purple-600 hover:text-purple-700"
                >
                  Go to Admin Portal →
                </Link>
              </p>
              <p>
                <Link to="/welcome" className="text-xs text-slate-400 hover:text-slate-600">
                  ← Back to Portal Selection
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;