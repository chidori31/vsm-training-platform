import { useId, useLayoutEffect, useRef } from "react";
import { metricNames } from "../simulation/contracts";
import type { AssignmentDetail } from "./contracts";

const labels = {
  all: "Все",
  not_started: "Не начато",
  active: "В процессе",
  completed: "Завершено",
  other: "Другое",
};
type State = keyof typeof labels;
type Members = AssignmentDetail["members"];
export type RosterFilter = { query: string; state: State };

function memberState(value: string) {
  return value === "active" || value === "completed" || value === "not_started"
    ? value
    : "other";
}

function normalize(value: string) {
  return value
    .normalize("NFC")
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .trim();
}

export function Roster({
  members,
  filter,
  change,
  onReview,
  returnTo,
}: {
  members: Members;
  filter: RosterFilter;
  change: (filter: RosterFilter) => void;
  onReview: (runId: string) => void;
  returnTo: string | null;
}) {
  const nameId = useId();
  const search = useRef<HTMLInputElement>(null);
  const reviewed = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    // The roster reloads on return. Respect focus moved during the request.
    if (returnTo && document.activeElement === document.body) {
      (reviewed.current ?? search.current)?.focus();
    }
  }, [returnTo]);
  const words = normalize(filter.query).split(/\s+/).filter(Boolean);
  const totals = {
    all: members.length,
    not_started: 0,
    active: 0,
    completed: 0,
    other: 0,
  };
  const visible = members.filter((member) => {
    const state = memberState(member.status);
    totals[state] += 1;
    if (filter.state !== "all" && state !== filter.state) return false;
    const name = normalize(member.display_name);
    return words.every((word) => name.includes(word));
  });
  const active = Boolean(filter.query) || filter.state !== "all";
  return (
    <div className="roster">
      <div className="roster-controls">
        <div
          className="roster-states"
          role="group"
          aria-label="Состояние задания"
        >
          {(Object.keys(labels) as State[]).map((state) =>
            state === "other" &&
            !totals.other &&
            filter.state !== "other" ? null : (
              <button
                type="button"
                key={state}
                aria-pressed={filter.state === state}
                onClick={() => change({ ...filter, state })}
              >
                {labels[state]} <strong>{totals[state]}</strong>
              </button>
            ),
          )}
        </div>
        <label>
          <span>Поиск участника</span>
          <input
            ref={search}
            type="search"
            autoComplete="off"
            placeholder="Имя или фамилия"
            value={filter.query}
            onChange={(e) => change({ ...filter, query: e.target.value })}
          />
        </label>
      </div>
      <div className="roster-meta">
        <p role="status" aria-atomic="true">
          {!members.length
            ? "В назначении пока нет участников."
            : !visible.length
              ? "Нет совпадений. Измените имя или состояние задания."
              : `Показано ${visible.length} из ${members.length}`}
        </p>
        {active && (
          <button
            type="button"
            onClick={() => {
              change({ query: "", state: "all" });
              search.current?.focus();
            }}
          >
            Сбросить фильтры
          </button>
        )}
      </div>
      {visible.length > 0 && (
        <div
          className="training-table-scroll"
          role="region"
          aria-label="Таблица результатов"
          tabIndex={0}
        >
          <table aria-label="Результаты участников">
            <thead>
              <tr>
                <th scope="col">Участник</th>
                <th scope="col">Состояние</th>
                {Object.entries(metricNames).map(([id, title]) => (
                  <th scope="col" key={id}>
                    {title}
                  </th>
                ))}
                <th scope="col">Разбор</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((member, i) => {
                const state = memberState(member.status);
                const runId = member.run_id;
                const metrics = member.metrics;
                const id = `${nameId}-member-${i}`;
                return (
                  <tr key={member.employee_id}>
                    <th scope="row" id={id}>
                      {member.display_name}
                    </th>
                    <td className="roster-state" data-state={state}>
                      {labels[state]}
                    </td>
                    {metrics ? (
                      Object.entries(metricNames).map(([metric, title]) => (
                        <td className="roster-score" key={metric}>
                          <span aria-hidden="true">{title}</span>
                          {metrics[metric as keyof typeof metrics] ?? "—"}
                        </td>
                      ))
                    ) : (
                      <td
                        className="roster-pending"
                        colSpan={Object.keys(metricNames).length}
                      >
                        Оценок пока нет
                      </td>
                    )}
                    <td className="roster-action">
                      {runId && state === "completed" ? (
                        <button
                          type="button"
                          ref={runId === returnTo ? reviewed : undefined}
                          aria-describedby={id}
                          onClick={() => onReview(runId)}
                        >
                          Разобрать
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
