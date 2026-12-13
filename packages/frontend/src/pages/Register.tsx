import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { api } from "../api/client";
import { LanguageSelect, useTranslation } from "../i18n/locale";
import { useAuthStore } from "../store/auth";
import { Faction } from "@tk/shared";

export default function Register() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = state?.from as unknown;
  const { setAuth } = useAuthStore();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    faction: Faction.WEI,
  });
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(false);
    setLoading(true);

    try {
      const response = await api.register(formData);
      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate(typeof from === "string" && /^\/(?![/\\])/.test(from) ? from : "/", { replace: true });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-red-900 to-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-gray-800 rounded-lg shadow-2xl p-8">
        <div className="auth-language"><LanguageSelect /></div>
        <h1 className="text-4xl font-bold text-center text-yellow-500 mb-2">
          {t("registerTitle")}
        </h1>
        <p className="text-center text-gray-400 mb-8">
          {t("chooseFaction")}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div role="alert" className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded">
              {t("registerFailed")}
            </div>
          )}

          <div>
            <label htmlFor="register-username" className="block text-sm font-medium text-gray-300 mb-2">
              {t("username")}
            </label>
            <input
              id="register-username"
              type="text"
              value={formData.username}
              onChange={(e) =>
                setFormData({ ...formData, username: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-yellow-500 text-white"
              required
            />
          </div>

          <div>
            <label htmlFor="register-email" className="block text-sm font-medium text-gray-300 mb-2">
              {t("email")}
            </label>
            <input
              id="register-email"
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-yellow-500 text-white"
              required
            />
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium text-gray-300 mb-2">
              {t("password")}
            </label>
            <input
              id="register-password"
              type="password"
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded focus:outline-none focus:border-yellow-500 text-white"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              {t("chooseFaction")}
            </label>
            <div className="grid grid-cols-3 gap-4">
              {([
                {
                  value: Faction.WEI,
                  name: "factionWei",
                  desc: "power",
                },
                {
                  value: Faction.SHU,
                  name: "factionShu",
                  desc: "balance",
                },
                {
                  value: Faction.WU,
                  name: "factionWu",
                  desc: "cunning",
                },
              ] as const).map((faction) => (
                <button
                  key={faction.value}
                  type="button"
                  aria-pressed={formData.faction === faction.value}
                  onClick={() =>
                    setFormData({ ...formData, faction: faction.value })
                  }
                  data-faction={faction.value}
                  className="faction-pick p-2 sm:p-4 rounded border-2 transition"
                >
                  <div className="text-lg font-bold">{t(faction.name)}</div>
                  <div className="text-sm text-gray-400">{t(faction.desc)}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-4 rounded transition disabled:opacity-50"
          >
            {t(loading ? "registering" : "register")}
          </button>
        </form>

        <p className="mt-6 text-center text-gray-400">
          {t("hasAccount")}{" "}
          <Link to="/login" state={state} className="text-yellow-500 hover:text-yellow-400">
            {t("login")}
          </Link>
        </p>
      </div>
    </div>
  );
}
