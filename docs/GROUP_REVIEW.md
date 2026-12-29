# Reviewing one training group

The training service uses React, TypeScript, FastAPI and PostgreSQL. A group
assignment fixes the case version, mode and initial conditions. An instructor
can compare participants in that assignment and discuss an action with its author.

[Local setup in Russian](../README.md#3-быстрый-запуск-для-жюри) · [Guide in Russian](TRAINING_GUIDE.md#учебная-группа)

**[Whose attempts are ready for review?](https://chidori31.github.io/chidori31/vsm/#roster-complete)** Four participants have finished. [Participants 03 and 06](https://chidori31.github.io/chidori31/vsm/#roster-waiting) have yet to start and have no score. This example keeps the full fictional roster visible for comparison. The instructor dashboard hides rows outside the filter.

![Eight fictional participants, four completed, two active and two yet to start.](screenshots/group.png)

## Follow an assignment

1. In a local demo, choose the instructor persona under **Мой прогресс**.
   Open **Смена → Учебная группа**. Create a group assignment or choose an existing one.
2. Select **Не начато** (not started), **В процессе** (in progress) or
   **Завершено** (completed). The counters describe the full assignment.
3. Search for part of a name. The words in `01 проводник` match
   `Учебный проводник 01` in either order. The search ignores case and
   treats Russian `е` and `ё` alike.
4. Open **Разобрать** on a completed run. Pick a journal entry to leave
   feedback. Returning to the group keeps the filters. Switching to another
   assignment resets them.

Press **Enter** on **Разобрать** to focus the review heading. From there,
**Shift+Tab** and **Enter** take you back to the same attempt, even if the rows
have moved. If the attempt is no longer visible, focus moves to the search box.

The browser filters existing rows in memory. The search terms are not stored
in the URL or browser storage, or sent to the server. **Обновить результаты**
reloads the assignment and its counts. The difficulty summary always describes
the whole group. Missing scores and zero scores are displayed separately.

![Two fictional participants in the mobile in-progress view.](screenshots/group-mobile.png)

## Reproduce the checks

From `frontend/` with the repository's Node.js version and dependencies installed,
run the component suite.

```sh
npm ci
npm test -- src/training/Roster.test.tsx
npm run build
```

The [browser test](../frontend/e2e/training.spec.ts) also follows the group
through assignment, completion, search, feedback and return. It requires the
isolated synthetic Docker environment described in the [test instructions](../README.md#7-тесты).
The screenshots above use an eight-person UI fixture with fictional names and scores.

[Component](../frontend/src/training/Roster.tsx) · [Tests](../frontend/src/training/Roster.test.tsx) · [Access boundaries](../SECURITY.md)
