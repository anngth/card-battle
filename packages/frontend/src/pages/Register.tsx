import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuthStore } from "../store/auth";
import { Faction } from "@tk/shared";

export default function Register() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    faction: Faction.WEI,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.register(formData);
      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate("/");
    } catch (err) {
      setError((err instanceof Error && err.message) || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-red-900 to-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-gray-800 rounded-lg shadow-2xl p-8">
        <h1 className="text-4xl font-bold text-center text-yellow-500 mb-2">
          Join the Conquest
        </h1>
        <p className="text-center text-gray-400 mb-8">
          Choose your faction wisely
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="register-username" className="block text-sm font-medium text-gray-300 mb-2">
              Username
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
              Email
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
              Password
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
              Choose Your Faction
            </label>
            <div className="grid grid-cols-3 gap-4">
              {[
                {
                  value: Faction.WEI,
                  name: "Wei",
                  color: "red",
                  desc: "Power",
                },
                {
                  value: Faction.SHU,
                  name: "Shu",
                  color: "green",
                  desc: "Balance",
                },
                {
                  value: Faction.WU,
                  name: "Wu",
                  color: "blue",
                  desc: "Cunning",
                },
              ].map((faction) => (
                <button
                  key={faction.value}
                  type="button"
                  onClick={() =>
                    setFormData({ ...formData, faction: faction.value })
                  }
                  className={`p-4 rounded border-2 transition ${
                    formData.faction === faction.value
                      ? `border-${faction.color}-500 bg-${faction.color}-900/50`
                      : "border-gray-600 hover:border-gray-500"
                  }`}
                >
                  <div className="text-lg font-bold">{faction.name}</div>
                  <div className="text-sm text-gray-400">{faction.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-4 rounded transition disabled:opacity-50"
          >
            {loading ? "Creating Account..." : "Register"}
          </button>
        </form>

        <p className="mt-6 text-center text-gray-400">
          Already have an account?{" "}
          <Link to="/login" className="text-yellow-500 hover:text-yellow-400">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
