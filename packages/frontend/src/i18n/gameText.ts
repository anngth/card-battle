import { CardType, Faction } from "@tk/shared";
import { ApiError } from "../api/client";
import { illustratedCards } from "./cardCatalog";
import type { useTranslation } from "./locale";
import type { MessageKey } from "./messages";

const names: Record<string, string> = {
  "wei-archer": "Cung thủ Ngụy", "wei-berserker": "Cuồng binh Ngụy",
  "shu-healer": "Y sư Thục", "shu-spearman": "Thương binh Thục", "wu-scout": "Trinh sát Ngô",
  ambush: "Phục kích",
  "cao-cao": "Tào Tháo", "wei-cavalry": "Kỵ binh Ngụy", "wei-war-drummer": "Trống trận Ngụy",
  "liu-bei": "Lưu Bị", "shu-strategist": "Quân sư Thục", "shu-guardian": "Hộ Vệ Thục",
  "sun-ce": "Tôn Sách", "wu-naval-unit": "Thủy quân Ngô", "wu-assassin": "Sát thủ Ngô",
  "village-militia": "Dân binh", "frontier-scout": "Trinh sát biên ải", "river-guards": "Vệ binh sông",
  "mountain-archers": "Cung thủ sơn địa", "caravan-escort": "Hộ tống thương đoàn",
};

export const factionLabels: Record<Faction, MessageKey> = {
  [Faction.WEI]: "factionWei", [Faction.SHU]: "factionShu", [Faction.WU]: "factionWu", [Faction.NEUTRAL]: "factionNeutral",
};

export const cardName = (card: { name: string }, locale: string) =>
  locale === "vi" ? names[illustratedCards.get(card.name) ?? ""] ?? card.name : card.name;
export const searchKey = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").trim();
export type Translator = ReturnType<typeof useTranslation>["t"];
export const factionText = (key: string, t: Translator) => {
  const label = factionLabels[key as Faction];
  return label ? t(label) : key;
};

const typeNamesVi: Record<CardType, string> = {
  [CardType.GENERAL]: "Danh tướng", [CardType.SOLDIER]: "Quân lính", [CardType.STRATAGEM]: "Mưu kế",
  [CardType.EQUIPMENT]: "Trang bị", [CardType.ADVISOR]: "Quân sư",
};
export const typeText = (type: CardType, locale: string) => locale === "vi" ? typeNamesVi[type] ?? type : type;
const raritiesVi: Record<string, string> = {
  Common: "Thường", Uncommon: "Khá hiếm", Rare: "Hiếm", Epic: "Sử thi", Legendary: "Huyền thoại",
};
export const rarityText = (rarity: string, locale: string) => locale === "vi" ? raritiesVi[rarity] ?? rarity : rarity;

const abilityNamesVi: Record<string, string> = {
  Tyranny: "Uy quyền", Benevolence: "Nhân nghĩa", "Naval Superiority": "Ưu thế thủy chiến",
  Charge: "Xung kích", "Defensive Stance": "Thế thủ", "Healing Touch": "Y thuật", "Tidal Wave": "Sóng triều",
  "Quick Strike": "Tốc kích", "Surprise Attack": "Đòn bất ngờ", "Death Rage": "Cuồng nộ tử chiến",
  "Tactical Insight": "Thấu thế trận", Execute: "Kết liễu", "Battle Cry": "Hiệu lệnh", "Shield Wall": "Tường khiên",
};
export const abilityName = (name: string, locale: string) => locale === "vi" ? abilityNamesVi[name] ?? name : name;

const cardLinesVi: Record<string, string> = {
  "Draw 2 cards when Cao Cao is defeated.": "Rút 2 lá khi Tào Tháo bị hạ.",
  "Restore 3 HP to all friendly units when played": "Hồi 3 Máu cho mọi quân mình khi ra bài.",
  "Deal 2 damage to all enemies when played": "Gây 2 sát thương lên mọi quân địch khi ra bài.",
  "Deal 3 damage to target enemy on attack": "Gây thêm 3 sát thương lên quân địch bị nhắm khi tấn công.",
  "+2 Defense while on board": "Tăng 2 Phòng thủ khi còn trên bàn.",
  "Restore 3 HP to all allies at turn end": "Hồi 3 Máu cho toàn bộ quân mình ở cuối lượt.",
  "Deal 1 damage to all enemies at turn start": "Gây 1 sát thương lên mọi quân địch đầu lượt.",
  "+2 Attack on play": "Tăng 2 Tấn công khi ra bài.",
  "Deal 5 damage to target enemy": "Gây 5 sát thương lên quân địch được nhắm.",
  "Deal 4 damage to all enemies on death": "Gây 4 sát thương lên mọi quân địch khi bị hạ.",
  "Draw 1 card when played": "Rút 1 lá khi ra bài.",
  "Destroy target enemy with 3 or less health": "Kết liễu một quân địch còn tối đa 3 Máu với 2 năng lượng bổ sung.",
  "Optional on play: spend 2 extra energy to defeat an enemy with 3 or less health.": "Khi ra bài, có thể tốn thêm 2 năng lượng để hạ một quân địch còn tối đa 3 Máu.",
  "+1 Attack to all allies while on board": "Tăng 1 Tấn công cho đồng minh khi còn trên bàn.",
  "+2 Defense to all allies when played": "Tăng 2 Phòng thủ cho mọi đồng minh khi ra bài.",
  "I prefer practical control to idealistic fantasies.": "Ta chọn quyền kiểm soát thực tế thay vì mộng tưởng.",
  "Benevolence and righteousness shall guide my path.": "Nhân nghĩa sẽ soi đường cho ta.",
  "The rivers are our domain.": "Sông nước là đất của chúng ta.",
  "Swift strike, crushing victory.": "Đánh nhanh, thắng lớn.",
  "Our arrows blot out the sun.": "Mưa tên của chúng ta che cả mặt trời.",
  "We stand united.": "Chúng ta đứng vững bên nhau.",
  "Compassion is our strength.": "Lòng nhân ái là sức mạnh của chúng ta.",
  "Masters of the waters.": "Bá chủ sông nước.",
  "Unseen, unstoppable.": "Không ai thấy, không ai cản được.",
  "The best battle is won without being seen.": "Trận hay nhất là trận thắng khi địch chưa thấy ta.",
  "Even in death, I strike.": "Dù ngã xuống, ta vẫn tung đòn.",
  "Knowledge is the greatest weapon.": "Tri thức là vũ khí lợi hại nhất.",
  "One strike, one kill.": "Một đòn kết liễu.",
  "The drums of war echo across the battlefield.": "Tiếng trống trận vang khắp chiến trường.",
  "None shall pass while I stand.": "Chừng nào ta còn đứng, không ai được qua.",
};
export function cardLine(line: string, locale: string) {
  const description = line === "Draw 2 cards when an enemy unit dies" ? "Draw 2 cards when Cao Cao is defeated." : line;
  return locale === "vi" ? cardLinesVi[description] ?? description : description;
}

export const deckText = (name: string, faction: Faction, locale: string, t: Translator) =>
  locale === "vi" && name === `${faction} Starter` ? t("starterName", { faction: factionText(faction, t) }) : name;

export function localizedError(error: Error, t: Translator, locale: string) {
  if (locale !== "vi") return error.message;
  if (error instanceof ApiError) {
    if (error.status === 409) return t("boardChanged");
    if (error.status === 429 || error.status === 503) return t("limited");
    if (error.status === 404) return t("accountMissing");
  }
  return t("error");
}
