"use client";

import { Select } from "@base-ui/react/select";
import { Combobox } from "@base-ui/react/combobox";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Repo } from "@/lib/team/model";
import { Icon } from "./art";

type Item = { value: string; label: string; lang?: string };
type PickerProps = {
  name: string;
  value: string;
  onChange: (value: string) => void;
  items: Item[];
  icon: ReactNode;
  kind?: "language" | "filters";
  display?: string;
};

function Chevron() {
  return (
    <span className="chevron">
      <Icon name="down" size={14} />
    </span>
  );
}

export function Picker({ name, value, onChange, items, icon, kind, display }: PickerProps) {
  return (
    <Select.Root
      items={items}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(v);
      }}
      modal={false}
    >
      <Select.Trigger aria-label={name} title={name} className={"picker " + (kind ?? "")}>
        {icon}
        <span className="chosen">
          {display ?? items.find((option) => option.value === value)?.label}
        </span>
        <Chevron />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="floating"
          align={kind ? "end" : "start"}
          alignItemWithTrigger={false}
          sideOffset={6}
          collisionPadding={10}
        >
          <Select.Popup className={"pickerPanel " + (kind ?? "")}>
            <Select.List className="pickList">
              {items.map((item) => (
                <Select.Item className="optionRow" key={item.value} value={item.value}>
                  <Select.ItemText lang={item.lang}>{item.label}</Select.ItemText>
                  <Select.ItemIndicator className="tick">
                    <Icon name="check" size={16} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

export function RepoPicker({
  repos,
  repo,
  onChange,
}: {
  repos?: Repo[];
  repo?: Repo | null;
  onChange: (id: number) => void;
}) {
  const t = useTranslations("team");
  return (
    <Combobox.Root<Repo>
      items={repos ?? []}
      value={repo ?? null}
      isItemEqualToValue={(a, b) => a.id === b.id}
      itemToStringLabel={(r) => r.full}
      itemToStringValue={(r) => String(r.id)}
      onValueChange={(r) => {
        if (r) onChange(r.id);
      }}
      disabled={!repos?.length}
      autoHighlight
      modal={false}
    >
      <Combobox.Trigger className="picker repository" aria-label={t("repository")} id="repository">
        <Icon name="repo" />
        <span className="chosen" title={repo?.full}>
          {repo?.full ?? t(!repos ? "loadingRepos" : repos.length ? "chooseRepo" : "noRepos")}
        </span>
        <Chevron />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="floating" sideOffset={6} align="start" collisionPadding={10}>
          <Combobox.Popup className="pickerPanel repos">
            <div className="repoQuery">
              <Icon name="search" size={16} />
              <Combobox.Input aria-label={t("searchRepos")} placeholder={t("searchRepos")} />
            </div>
            <Combobox.Empty className="noMatches">{t("noMatches")}</Combobox.Empty>
            <Combobox.List className="pickList">
              {(r: Repo) => (
                <Combobox.Item key={r.id} value={r} className="optionRow" title={r.full}>
                  <Icon name="repo" size={16} />
                  <span className="repoPath">
                    <span>{r.full.split("/")[0]}/</span>
                    {r.full.split("/")[1]}
                  </span>
                  <Combobox.ItemIndicator className="tick">
                    <Icon name="check" size={16} />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
