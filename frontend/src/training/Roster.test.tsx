import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InstructorPanel } from "./InstructorPanel";

const scores = {
  safety: 0,
  service: 84,
  regulation: 73,
  prioritization: 54,
  communication: 18,
};

function member(name: string, status = "not_started", id = name) {
  return {
    employee_id: id,
    display_name: name,
    status,
    run_id: status === "not_started" ? null : "run-" + id,
    metrics: status === "completed" ? scores : null,
  };
}

const sample = [
  member("Алёна Серова", "completed", "1"),
  member("Семён Антонов", "active", "2"),
  member("Алёна Минаева", "not_started", "3"),
];

function setup(members = sample) {
  let current = members;
  const items = ["a", "b"].map((id) => ({
    id,
    title: "Задание " + id,
    mode: "demo",
    created_at: "2026-09-10",
    member_count: members.length,
    completed_count: 1,
  }));
  const read = vi.fn(async (path: string) => {
    if (path === "/training/assignments") return { items };
    if (
      path === "/training/assignments/a" ||
      path === "/training/assignments/b"
    ) {
      const row = path.endsWith("/a") ? items[0] : items[1];
      return {
        ...row,
        members: row.id === "a" ? current : [member("Иван Орлов")],
        difficulties: [{ title: "Последовательность действий", count: 3 }],
      };
    }
    throw new Error("Нет данных разбора");
  });
  const write = vi.fn();
  render(<InstructorPanel read={read} write={write} />);
  return {
    read,
    write,
    replace: (rows: typeof sample) => {
      current = rows;
    },
  };
}

const search = () =>
  screen.findByRole("searchbox", { name: "Поиск участника" });
const button = (name: RegExp) => screen.getByRole("button", { name });

describe("assignment roster", () => {
  it("combines multi-word Russian search and status locally while preserving group counts", async () => {
    const { read, write } = setup();
    const input = await search();
    const reads = read.mock.calls.length;
    expect(screen.getAllByText("Оценок пока нет")).toHaveLength(2);
    expect(button(/Все 3/)).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(input, { target: { value: "  СЕРОВ   алена " } });
    expect(screen.getByText("Алёна Серова")).toBeInTheDocument();
    expect(screen.queryByText("Семён Антонов")).not.toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    fireEvent.click(button(/Не начато 1/));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/Нет совпадений/)).toBeInTheDocument();
    expect(
      screen.getByText(/Последовательность действий · 3/),
    ).toBeInTheDocument();
    fireEvent.click(button(/Сбросить/));
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(screen.getByText("Алёна Минаева")).toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(reads);
    expect(write).not.toHaveBeenCalled();
  });

  it("limits review to completed attempts and returns to the same selection", async () => {
    const { read, write } = setup();
    fireEvent.change(await search(), { target: { value: "Алёна" } });
    fireEvent.click(button(/Завершено 1/));
    fireEvent.click(button(/^Разобрать$/));
    expect(
      await screen.findByRole("heading", { name: "Разбор участника" }),
    ).toHaveFocus();
    expect(read.mock.calls.map(([url]) => url)).toContain(
      "/training/instructor/runs/run-1",
    );
    fireEvent.click(button(/К учебной группе/));
    expect(await search()).toHaveValue("Алёна");
    expect(button(/^Разобрать$/)).toHaveFocus();
    expect(button(/Завершено 1/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Алёна Минаева")).not.toBeInTheDocument();
    fireEvent.click(button(/В процессе 1/));
    expect(
      screen.queryByRole("button", { name: "Разобрать" }),
    ).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });

  it("returns to the same attempt after rows move and uses search if the attempt disappears", async () => {
    const first = member("Алина", "completed", "1");
    const second = member("Михаил", "completed", "2");
    const { replace } = setup([first, second]);
    const review = () =>
      within(screen.getByRole("row", { name: /Михаил/ })).getByRole("button");
    await search();
    fireEvent.click(review());
    replace([second, first]);
    fireEvent.click(button(/К учебной группе/));
    await search();
    expect(review()).toHaveFocus();
    fireEvent.click(review());
    replace([first]);
    fireEvent.click(button(/К учебной группе/));
    expect(await search()).toHaveFocus();
    expect(button(/^Разобрать$/)).not.toHaveFocus();
  });

  it("leaves focus with an instructor who moved on before results loaded", async () => {
    setup();
    await search();
    fireEvent.click(button(/^Разобрать$/));
    fireEvent.click(button(/К учебной группе/));
    const select = screen.getByRole("combobox", { name: "Назначение группы" });
    select.focus();
    await search();
    expect(select).toHaveFocus();
  });

  it("recalculates counts after refresh and resets filters for another assignment", async () => {
    const { replace } = setup();
    const input = await search();
    fireEvent.change(input, { target: { value: "семен" } });
    fireEvent.click(button(/В процессе 1/));
    expect(screen.getByText("Семён Антонов")).toBeInTheDocument();
    replace([member("Семён Антонов", "completed", "2")]);
    fireEvent.click(button(/Обновить результаты/));
    await screen.findByRole("button", { name: /В процессе 0/ });
    expect(input).toHaveValue("семен");
    expect(screen.getByText(/Нет совпадений/)).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("combobox", { name: "Назначение группы" }),
      { target: { value: "b" } },
    );
    await screen.findByText("Иван Орлов");
    expect(await search()).toHaveValue("");
    expect(button(/Все 1/)).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps an unknown status distinct from a participant who has not started", async () => {
    setup([member("Новое состояние", "future"), member("Участник")]);
    await search();
    fireEvent.click(button(/Другое 1/));
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Новое состояние")).toBeInTheDocument();
    expect(table.queryByText("Не начато")).not.toBeInTheDocument();
    expect(table.queryByRole("button")).not.toBeInTheDocument();
  });

  it("distinguishes an empty group from an empty search result", async () => {
    setup([]);
    await screen.findByText(/В назначении пока нет участников/);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/Нет совпадений/)).not.toBeInTheDocument();
  });
});
