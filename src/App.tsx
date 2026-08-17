import { FormEvent, useEffect, useMemo, useState } from "react";

type Frequency =
  | { type: "daily" }
  | { type: "specific"; days: number[] };

type Habit = {
  id: string;
  name: string;
  icon: string;
  color: string;
  frequency: Frequency;
  target?: string;
  createdAt: string;
  completions: Record<string, boolean>;
};

type NewHabitState = {
  name: string;
  icon: string;
  color: string;
  frequencyType: "daily" | "specific";
  days: number[];
  target: string;
};

const STORAGE_KEY = "pulse-habit-tracker-habits";
const THEME_KEY = "pulse-habit-tracker-theme";
const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const iconOptions = ["💧", "📚", "🏃", "🧘", "✍️", "🥗", "🎧", "🛌", "🌿", "⚡"];
const colorOptions = ["#F59E0B", "#7C3AED", "#10B981", "#EF7C45", "#06B6D4", "#EC4899"];

const pad = (value: number) => String(value).padStart(2, "0");

const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const fromDateKey = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const isSameOrAfter = (date: Date, start: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() >=
  new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();

const isHabitDueOn = (habit: Habit, date: Date) => {
  if (!isSameOrAfter(date, fromDateKey(habit.createdAt))) return false;
  if (habit.frequency.type === "daily") return true;
  return habit.frequency.days.includes(date.getDay());
};

const createSeedHabits = (): Habit[] => {
  const today = new Date();
  const habits: Habit[] = [
    {
      id: crypto.randomUUID(),
      name: "Hydrate early",
      icon: "💧",
      color: "#06B6D4",
      target: "Drink 8 glasses of water",
      frequency: { type: "daily" },
      createdAt: toDateKey(addDays(today, -80)),
      completions: {},
    },
    {
      id: crypto.randomUUID(),
      name: "Read without scrolling",
      icon: "📚",
      color: "#7C3AED",
      target: "20 focused pages",
      frequency: { type: "daily" },
      createdAt: toDateKey(addDays(today, -72)),
      completions: {},
    },
    {
      id: crypto.randomUUID(),
      name: "Evening stretch",
      icon: "🧘",
      color: "#10B981",
      target: "10 minutes",
      frequency: { type: "specific", days: [1, 2, 3, 4, 5] },
      createdAt: toDateKey(addDays(today, -64)),
      completions: {},
    },
  ];

  habits.forEach((habit, habitIndex) => {
    for (let i = 89; i >= 0; i -= 1) {
      const date = addDays(today, -i);
      if (!isHabitDueOn(habit, date)) continue;
      const wave = (i + habitIndex * 3) % 9;
      const consistentPatch = i < 11 && habitIndex !== 1;
      const completed = consistentPatch || wave > 1;
      if (completed) habit.completions[toDateKey(date)] = true;
    }
  });

  return habits;
};

const getCurrentStreak = (habit: Habit, anchor = new Date()) => {
  let streak = 0;
  let cursor = new Date(anchor);

  // Streak calculation: walk backward one calendar day at a time. Days that are
  // not scheduled for this habit are skipped, while the first scheduled day
  // without a completion immediately breaks the consecutive chain.
  while (isSameOrAfter(cursor, fromDateKey(habit.createdAt))) {
    if (!isHabitDueOn(habit, cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }

    if (!habit.completions[toDateKey(cursor)]) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
};

const getLongestStreak = (habit: Habit) => {
  let longest = 0;
  let running = 0;
  const today = new Date();
  const start = fromDateKey(habit.createdAt);

  for (let cursor = new Date(start); isSameOrAfter(today, cursor); cursor = addDays(cursor, 1)) {
    if (!isHabitDueOn(habit, cursor)) continue;
    if (habit.completions[toDateKey(cursor)]) {
      running += 1;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  return longest;
};

const getRollingIntensity = (habit: Habit, date: Date) => {
  if (!habit.completions[toDateKey(date)]) return 0;
  let completed = 0;
  let scheduled = 0;

  for (let i = 0; i < 7; i += 1) {
    const cursor = addDays(date, -i);
    if (!isHabitDueOn(habit, cursor)) continue;
    scheduled += 1;
    if (habit.completions[toDateKey(cursor)]) completed += 1;
  }

  const ratio = scheduled ? completed / scheduled : 0;
  return Math.max(1, Math.ceil(ratio * 4));
};

const getLast90Days = () =>
  Array.from({ length: 90 }, (_, index) => addDays(new Date(), index - 89));

const buildHeatmapWeeks = () => {
  const days = getLast90Days();
  const weeks: (Date | null)[][] = [];

  // Heatmap date mapping: the last 90 days are laid into columns by week and
  // rows by date.getDay() (0 Sun through 6 Sat). Leading blanks align the first
  // partial week so every column reads like a GitHub contribution graph.
  days.forEach((date, index) => {
    const offsetIndex = index + days[0].getDay();
    const column = Math.floor(offsetIndex / 7);
    const row = date.getDay();
    if (!weeks[column]) weeks[column] = Array(7).fill(null);
    weeks[column][row] = date;
  });

  return weeks;
};

const getWeeklyCompletion = (habits: Habit[]) => {
  const today = new Date();
  const sunday = addDays(today, -today.getDay());

  return dayLabels.map((label, index) => {
    const date = addDays(sunday, index);
    const due = habits.filter((habit) => isHabitDueOn(habit, date));
    const completed = due.filter((habit) => habit.completions[toDateKey(date)]).length;
    return {
      label,
      value: due.length ? Math.round((completed / due.length) * 100) : 0,
    };
  });
};

function App() {
  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : createSeedHabits();
  });
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" ? "dark" : "light";
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [completedPulseId, setCompletedPulseId] = useState<string | null>(null);
  const [newHabit, setNewHabit] = useState<NewHabitState>({
    name: "",
    icon: "💧",
    color: "#F59E0B",
    frequencyType: "daily",
    days: [1, 2, 3, 4, 5],
    target: "",
  });

  const todayKey = toDateKey(new Date());
  const heatmapWeeks = useMemo(buildHeatmapWeeks, []);
  const todaysHabits = habits.filter((habit) => isHabitDueOn(habit, new Date()));
  const completedToday = todaysHabits.filter((habit) => habit.completions[todayKey]).length;
  const totalScheduled = habits.reduce((total, habit) => {
    return total + getLast90Days().filter((date) => isHabitDueOn(habit, date)).length;
  }, 0);
  const totalCompleted = habits.reduce((total, habit) => {
    return total + getLast90Days().filter((date) => isHabitDueOn(habit, date) && habit.completions[toDateKey(date)]).length;
  }, 0);
  const completionRate = totalScheduled ? Math.round((totalCompleted / totalScheduled) * 100) : 0;
  const bestActiveStreak = habits.length ? Math.max(...habits.map((habit) => getCurrentStreak(habit))) : 0;
  const weeklyCompletion = getWeeklyCompletion(habits);
  const selectedHabit = habits.find((habit) => habit.id === selectedHabitId) ?? null;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  }, [habits]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleHabitToday = (habitId: string) => {
    setHabits((current) =>
      current.map((habit) => {
        if (habit.id !== habitId) return habit;
        const isCompleted = Boolean(habit.completions[todayKey]);
        const nextCompletions = { ...habit.completions };
        if (isCompleted) {
          delete nextCompletions[todayKey];
        } else {
          nextCompletions[todayKey] = true;
          setCompletedPulseId(habitId);
          window.setTimeout(() => setCompletedPulseId(null), 650);
        }
        return { ...habit, completions: nextCompletions };
      }),
    );
  };

  const addHabit = (event: FormEvent) => {
    event.preventDefault();
    if (!newHabit.name.trim()) return;

    const habit: Habit = {
      id: crypto.randomUUID(),
      name: newHabit.name.trim(),
      icon: newHabit.icon,
      color: newHabit.color,
      target: newHabit.target.trim() || undefined,
      frequency:
        newHabit.frequencyType === "daily"
          ? { type: "daily" }
          : { type: "specific", days: [...newHabit.days].sort() },
      createdAt: todayKey,
      completions: {},
    };

    setHabits((current) => [habit, ...current]);
    setNewHabit({ name: "", icon: "💧", color: "#F59E0B", frequencyType: "daily", days: [1, 2, 3, 4, 5], target: "" });
    setIsModalOpen(false);
  };

  const deleteHabit = (habitId: string) => {
    setHabits((current) => current.filter((habit) => habit.id !== habitId));
    setSelectedHabitId(null);
  };

  const toggleFrequencyDay = (day: number) => {
    setNewHabit((current) => {
      const days = current.days.includes(day)
        ? current.days.filter((value) => value !== day)
        : [...current.days, day];
      return { ...current, days: days.length ? days : current.days };
    });
  };

  return (
    <main className="min-h-screen bg-[#F8F9FB] text-slate-800 transition-colors duration-200 dark:bg-[#0F172A] dark:text-slate-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-[1.4rem] border border-white/80 bg-white/85 px-4 py-3 shadow-[0_2px_12px_rgba(0,0,0,0.06)] backdrop-blur dark:border-white/10 dark:bg-slate-900/80">
          <button className="flex items-center gap-3 text-left" onClick={() => setSelectedHabitId(null)}>
            <span className="grid size-11 place-items-center rounded-2xl bg-amber-500 text-xl shadow-lg shadow-amber-500/20">✓</span>
            <span>
              <span className="block font-heading text-xl font-bold tracking-tight text-slate-950 dark:text-white">Pulse</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">Small wins, visible momentum</span>
            </span>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:border-amber-400 dark:border-slate-700 dark:hover:border-amber-300"
            >
              {theme === "dark" ? "Light" : "Dark"} mode
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="rounded-full bg-amber-500 px-5 py-2 text-sm font-bold text-white shadow-lg shadow-amber-500/25 transition hover:-translate-y-0.5 hover:bg-amber-400"
            >
              Add habit
            </button>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <OverviewCard icon="🔥" label="Current streak" value={`${bestActiveStreak} days`} tone="amber" />
          <OverviewCard icon="✅" label="Habits completed today" value={`${completedToday}/${todaysHabits.length}`} tone="emerald" />
          <OverviewCard icon="◼" label="Overall completion rate" value={`${completionRate}%`} tone="violet" />
        </section>

        <section className="grid items-start gap-6 lg:grid-cols-[1fr_0.9fr]">
          <div className="space-y-6">
            <section className="rounded-[1.4rem] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:bg-slate-900">
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-950 dark:text-white">Today&apos;s habits</h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tap a circle when the action is done. Progress saves automatically.</p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {todaysHabits.map((habit) => {
                  const isCompleted = Boolean(habit.completions[todayKey]);
                  return (
                    <button
                      key={habit.id}
                      onClick={() => toggleHabitToday(habit.id)}
                      className="group flex items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-slate-200 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-slate-700"
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-2xl" style={{ backgroundColor: `${habit.color}18` }}>
                        {habit.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-slate-900 dark:text-white">{habit.name}</span>
                        <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{habit.target || "Keep the promise you made to yourself"}</span>
                      </span>
                      <span className="hidden font-heading text-lg font-bold text-amber-500 sm:inline">🔥 {getCurrentStreak(habit)}</span>
                      <span
                        className={`relative grid size-10 shrink-0 place-items-center rounded-full border-2 transition duration-200 ${
                          isCompleted ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white text-transparent dark:border-slate-600 dark:bg-slate-900"
                        } ${completedPulseId === habit.id ? "complete-pop" : ""}`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}

                {!todaysHabits.length && (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    No habits scheduled for today. Add one to start building momentum.
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-[1.4rem] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:bg-slate-900">
              <div className="mb-5">
                <h2 className="font-heading text-2xl font-bold text-slate-950 dark:text-white">Weekly progress</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Completion percentage for each day of the current week.</p>
              </div>
              <div className="flex h-56 items-end gap-3 sm:gap-5">
                {weeklyCompletion.map((day) => (
                  <div key={day.label} className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex h-40 w-full items-end rounded-full bg-slate-100 p-1 dark:bg-slate-800">
                      <div
                        className="w-full rounded-full bg-gradient-to-t from-amber-500 to-emerald-400 transition-all duration-500"
                        style={{ height: `${Math.max(day.value, 4)}%` }}
                        title={`${day.value}%`}
                      />
                    </div>
                    <span className="font-heading text-sm font-bold">{day.value}%</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{day.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="rounded-[1.4rem] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:bg-slate-900 lg:sticky lg:top-5">
            {selectedHabit ? (
              <HabitDetail habit={selectedHabit} weeks={heatmapWeeks} onDelete={deleteHabit} onClose={() => setSelectedHabitId(null)} />
            ) : (
              <div>
                <h2 className="font-heading text-2xl font-bold text-slate-950 dark:text-white">Habit detail</h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Choose a habit from the heatmap to inspect streak history and manage it.</p>
                <div className="mt-8 rounded-3xl bg-gradient-to-br from-amber-500 to-violet-600 p-6 text-white shadow-xl shadow-amber-500/20">
                  <p className="font-heading text-5xl font-black">{bestActiveStreak}</p>
                  <p className="mt-2 font-semibold">best active streak days</p>
                  <p className="mt-6 text-sm text-white/80">Every filled square is proof you showed up. Misses stay neutral so the next square feels easy to start.</p>
                </div>
              </div>
            )}
          </aside>
        </section>

        <section className="rounded-[1.4rem] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] dark:bg-slate-900">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-bold text-slate-950 dark:text-white">90-day heatmap</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">A contribution-style view of consistency for every habit.</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Less</span><span className="size-3 rounded-sm bg-slate-200 dark:bg-slate-700" /><span className="size-3 rounded-sm bg-amber-200" /><span className="size-3 rounded-sm bg-amber-400" /><span className="size-3 rounded-sm bg-amber-600" /><span>More</span>
            </div>
          </div>
          <div className="space-y-6">
            {habits.map((habit) => (
              <button key={habit.id} onClick={() => setSelectedHabitId(habit.id)} className="block w-full text-left">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-xl">{habit.icon}</span>
                    <span className="truncate font-semibold text-slate-900 dark:text-white">{habit.name}</span>
                  </div>
                  <span className="font-heading text-sm font-bold text-amber-500">🔥 {getCurrentStreak(habit)} days</span>
                </div>
                <Heatmap habit={habit} weeks={heatmapWeeks} />
              </button>
            ))}
          </div>
        </section>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={() => setIsModalOpen(false)}>
          <form
            onSubmit={addHabit}
            onMouseDown={(event) => event.stopPropagation()}
            className="modal-rise w-full max-w-xl rounded-t-[1.75rem] bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-[1.75rem]"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-heading text-2xl font-bold text-slate-950 dark:text-white">Add a habit</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Make it small enough to repeat and clear enough to remember.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>

            <div className="grid gap-4">
              <label className="grid gap-2 text-sm font-semibold">
                Habit name
                <input
                  value={newHabit.name}
                  onChange={(event) => setNewHabit({ ...newHabit, name: event.target.value })}
                  placeholder="Morning walk"
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-amber-400 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>

              <label className="grid gap-2 text-sm font-semibold">
                Optional target
                <input
                  value={newHabit.target}
                  onChange={(event) => setNewHabit({ ...newHabit, target: event.target.value })}
                  placeholder="10 minutes, 8 glasses, 20 pages"
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-amber-400 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>

              <div>
                <p className="mb-2 text-sm font-semibold">Icon</p>
                <div className="flex flex-wrap gap-2">
                  {iconOptions.map((icon) => (
                    <button key={icon} type="button" onClick={() => setNewHabit({ ...newHabit, icon })} className={`grid size-10 place-items-center rounded-xl text-xl transition ${newHabit.icon === icon ? "bg-amber-500" : "bg-slate-100 dark:bg-slate-800"}`}>{icon}</button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold">Color tag</p>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map((color) => (
                    <button key={color} type="button" onClick={() => setNewHabit({ ...newHabit, color })} className={`size-9 rounded-full transition ${newHabit.color === color ? "ring-4 ring-slate-200 dark:ring-slate-700" : ""}`} style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>

              <div className="grid gap-3">
                <p className="text-sm font-semibold">Frequency</p>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button type="button" onClick={() => setNewHabit({ ...newHabit, frequencyType: "daily" })} className={`rounded-xl py-2 text-sm font-bold transition ${newHabit.frequencyType === "daily" ? "bg-white shadow dark:bg-slate-950" : "text-slate-500"}`}>Daily</button>
                  <button type="button" onClick={() => setNewHabit({ ...newHabit, frequencyType: "specific" })} className={`rounded-xl py-2 text-sm font-bold transition ${newHabit.frequencyType === "specific" ? "bg-white shadow dark:bg-slate-950" : "text-slate-500"}`}>Specific days</button>
                </div>
                {newHabit.frequencyType === "specific" && (
                  <div className="flex flex-wrap gap-2">
                    {dayLabels.map((day, index) => (
                      <button key={day} type="button" onClick={() => toggleFrequencyDay(index)} className={`rounded-full px-3 py-2 text-xs font-bold transition ${newHabit.days.includes(index) ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}>{day}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button className="mt-6 w-full rounded-2xl bg-amber-500 px-5 py-3 font-bold text-white shadow-lg shadow-amber-500/25 transition hover:bg-amber-400">Create habit</button>
          </form>
        </div>
      )}
    </main>
  );
}

function OverviewCard({ icon, label, value, tone }: { icon: string; label: string; value: string; tone: "amber" | "emerald" | "violet" }) {
  const tones = {
    amber: "from-amber-500/15 to-amber-500/5 text-amber-600",
    emerald: "from-emerald-500/15 to-emerald-500/5 text-emerald-600",
    violet: "from-violet-500/15 to-violet-500/5 text-violet-600",
  };

  return (
    <article className="rounded-[1.4rem] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.06)] transition hover:-translate-y-0.5 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`grid size-10 place-items-center rounded-2xl bg-gradient-to-br ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-4 font-heading text-4xl font-black tracking-tight text-slate-950 dark:text-white">{value}</p>
    </article>
  );
}

function Heatmap({ habit, weeks }: { habit: Habit; weeks: (Date | null)[][] }) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
        {weeks.flatMap((week, columnIndex) =>
          week.map((date, rowIndex) => {
            const key = date ? toDateKey(date) : `blank-${columnIndex}-${rowIndex}`;
            const intensity = date && isHabitDueOn(habit, date) ? getRollingIntensity(habit, date) : -1;
            return (
              <span
                key={key}
                title={date ? `${habit.name}: ${habit.completions[toDateKey(date)] ? "completed" : "not completed"} on ${toDateKey(date)}` : ""}
                className="size-3.5 rounded-[4px] transition duration-200 hover:scale-125 sm:size-4"
                style={{ backgroundColor: getCellColor(habit.color, intensity) }}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}

function getCellColor(color: string, intensity: number) {
  if (intensity < 0) return "transparent";
  if (intensity === 0) return "var(--empty-cell)";
  const alpha = [0, 0.28, 0.45, 0.68, 0.95][intensity];
  return `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;
}

function HabitDetail({ habit, weeks, onDelete, onClose }: { habit: Habit; weeks: (Date | null)[][]; onDelete: (id: string) => void; onClose: () => void }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-2xl" style={{ backgroundColor: `${habit.color}18` }}>{habit.icon}</span>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-2xl font-bold text-slate-950 dark:text-white">{habit.name}</h2>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{habit.target || "No target added"}</p>
          </div>
        </div>
        <button onClick={onClose} className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current</p>
          <p className="mt-2 font-heading text-3xl font-black text-amber-500">🔥 {getCurrentStreak(habit)}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Longest</p>
          <p className="mt-2 font-heading text-3xl font-black text-emerald-500">{getLongestStreak(habit)}</p>
        </div>
      </div>

      <div className="mt-6">
        <p className="mb-3 text-sm font-bold text-slate-700 dark:text-slate-200">Full 90-day heatmap</p>
        <Heatmap habit={habit} weeks={weeks} />
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Frequency</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {habit.frequency.type === "daily" ? "Daily" : habit.frequency.days.map((day) => dayLabels[day]).join(", ")}
        </p>
      </div>

      <button onClick={() => onDelete(habit.id)} className="mt-6 w-full rounded-2xl border border-rose-200 px-4 py-3 font-bold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10">
        Delete habit
      </button>
    </div>
  );
}

export default App;