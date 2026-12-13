import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { LanguageSelect, useTranslation } from "../i18n/locale";
import { useAuthStore } from "../store/auth";

const navigation = [
  { path: "/", label: "home" },
  { path: "/collection", label: "collection" },
  { path: "/deck-builder", label: "deckBuilder" },
  { path: "/battle", label: "battle" },
  { path: "/leaderboard", label: "leaderboard" },
] as const;

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();

  return (
    <div className="game-shell">
      <header className="game-topbar">
        <div className="game-width topbar-content">
          <Link to="/" className="game-brand">
            <span className="brand-seal" aria-hidden="true">漢</span>
            <span>Three Kingdoms<span className="brand-accent"> Conquest</span></span>
          </Link>
          <nav className="game-nav" aria-label={t("navigation")}>
            {navigation.map(({ path, label }) => <NavLink to={path} end key={path}>{t(label)}</NavLink>)}
          </nav>
          <div className="account-controls">
            <LanguageSelect />
            <Link to="/profile" className="account-name" title={t("profile")}>{user?.username}</Link>
            <button type="button" className="game-button game-button--quiet" onClick={logout}>{t("logout")}</button>
          </div>
        </div>
      </header>
      <main className="game-width game-page">{children}</main>
    </div>
  );
}
