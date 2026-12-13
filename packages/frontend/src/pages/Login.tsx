import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { api } from "../api/client";
import { LanguageSelect, useTranslation } from "../i18n/locale";
import { useAuthStore } from "../store/auth";

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = state?.from as unknown;
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(false);
    setLoading(true);

    try {
      const response = await api.login(email, password);
      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate(typeof from === "string" && /^\/(?![/\\])/.test(from) ? from : "/", { replace: true });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-gray-800 rounded-lg shadow-2xl p-8">
        <div className="auth-language"><LanguageSelect /></div>
        <h1 className="text-4xl font-bold text-center text-yellow-500 mb-2">
          Three Kingdoms
        </h1>
        <p className="text-center text-gray-400 mb-8">{t("loginLead")}</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div role="alert" className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded">
              {t("loginFailed")}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-gray-300 mb-2">
              {t("email")}
            </label>
            <input
              id="login-email"
              autoComplete="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-yellow-500 text-white"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-gray-300 mb-2">
              {t("password")}
            </label>
            <input
              id="login-password"
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-yellow-500 text-white"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-4 rounded transition disabled:opacity-50"
          >
            {t(loading ? "loggingIn" : "login")}
          </button>
        </form>

        <p className="mt-6 text-center text-gray-400">
          {t("noAccount")}{" "}
          <Link
            to="/register" state={state}
            className="text-yellow-500 hover:text-yellow-400"
          >
            {t("register")}
          </Link>
        </p>
      </div>
    </div>
  );
}
