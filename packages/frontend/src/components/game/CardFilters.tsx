import { useTranslation } from "../../i18n/locale";
import { cardName, factionText, searchKey, typeText } from "../../i18n/gameText";
import { CardType, Faction, type Card } from "@tk/shared";

export type CardFilter = { name: string; faction: string; type: string; cost: string };
export const emptyFilter: CardFilter = { name: "", faction: "", type: "", cost: "" };

export function matchesCard(card: Card, filter: CardFilter) {
  return [card.name, cardName(card, "vi")].some((name) => searchKey(name).includes(searchKey(filter.name))) &&
    (!filter.faction || card.faction === filter.faction) && (!filter.type || card.type === filter.type) &&
    (!filter.cost || card.energyCost === Number(filter.cost));
}

export default function CardFilters({ value, onChange, factions = Object.values(Faction), costs }: {
  value: CardFilter;
  onChange: (filter: CardFilter) => void;
  factions?: Faction[];
  costs: number[];
}) {
  const { t, locale } = useTranslation();
  return (
    <div className="card-filters">
      <label className="filter-name">{t("search")}
        <input type="search" placeholder={t("cardNameField")} value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })} />
      </label>
      <label>{t("faction")}
        <select value={value.faction} onChange={(event) => onChange({ ...value, faction: event.target.value })}>
          <option value="">{t("allFactions")}</option>
          {factions.map((faction) => <option key={faction} value={faction}>{factionText(faction, t)}</option>)}
        </select>
      </label>
      <label>{t("cardType")}
        <select value={value.type} onChange={(event) => onChange({ ...value, type: event.target.value })}>
          <option value="">{t("allTypes")}</option>
          {Object.values(CardType).map((type) => <option key={type} value={type}>{typeText(type, locale)}</option>)}
        </select>
      </label>
      <label>{t("energy")}
        <select value={value.cost} onChange={(event) => onChange({ ...value, cost: event.target.value })}>
          <option value="">{t("anyCost")}</option>
          {costs.map((cost) => <option key={cost} value={cost}>{t("energyCount", { count: cost })}</option>)}
        </select>
      </label>
      {Object.values(value).some(Boolean) && (
        <button type="button" className="game-button" onClick={() => onChange(emptyFilter)}>{t("clearFilters")}</button>
      )}
    </div>
  );
}
