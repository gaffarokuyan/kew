import { UNIT, type NodeT } from "./course";
import { topicTitle } from "./gram";
import { t } from "./i18n";

export const nodeTitle = (n: NodeT) =>
  n.type === "learn" ? t("lesson", { n: n.k! }) : n.type === "sent" ? t("sentences") : n.type === "topic" ? topicTitle(n.k!) : n.type === "rule" ? t("ruleStop") : n.type === "write" ? t("writeStop") : n.type === "gtest" ? t("gtestStop") : n.type === "story" ? UNIT[n.unit].story!.title : t("chest");
