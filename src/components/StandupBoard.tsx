"use client";

import { FormEvent, useSyncExternalStore, useState } from "react";

type StandupNote = {
  id: string;
  name: string;
  text: string;
  done: boolean;
  createdAt: number;
};

type Filter = "all" | "open" | "done";

const STORAGE_KEY = "standup-notes";
const EMPTY_NOTES: StandupNote[] = [];
const PAGE_SIZE = 5;

let cachedNotes: StandupNote[] | null = null;
const listeners = new Set<() => void>();

function loadNotes(): StandupNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StandupNote[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (note) =>
        typeof note?.id === "string" &&
        typeof note?.name === "string" &&
        typeof note?.text === "string" &&
        typeof note?.done === "boolean" &&
        typeof note?.createdAt === "number",
    );
  } catch {
    return [];
  }
}

function getNotes(): StandupNote[] {
  if (cachedNotes === null) {
    cachedNotes = loadNotes();
  }
  return cachedNotes;
}

function setNotes(updater: (current: StandupNote[]) => StandupNote[]) {
  const next = updater(getNotes());
  cachedNotes = next;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getServerNotes() {
  return EMPTY_NOTES;
}

function useNotes() {
  return useSyncExternalStore(subscribe, getNotes, getServerNotes);
}

export default function StandupBoard() {
  const notes = useNotes();
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const [text, setText] = useState("");

  const visibleNotes =
    filter === "open"
      ? notes.filter((note) => !note.done)
      : filter === "done"
        ? notes.filter((note) => note.done)
        : notes;

  const totalPages = Math.max(1, Math.ceil(visibleNotes.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageStart = currentPage * PAGE_SIZE;
  const pagedNotes = visibleNotes.slice(pageStart, pageStart + PAGE_SIZE);
  const rangeStart = visibleNotes.length === 0 ? 0 : pageStart + 1;
  const rangeEnd = Math.min(pageStart + PAGE_SIZE, visibleNotes.length);
  const canGoPrev = currentPage > 0;
  const canGoNext = currentPage < totalPages - 1;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedText = text.trim();
    if (!trimmedName || !trimmedText) return;

    const next: StandupNote = {
      id: crypto.randomUUID(),
      name: trimmedName,
      text: trimmedText,
      done: false,
      createdAt: Date.now(),
    };

    setNotes((current) => [next, ...current]);
    setPage(0);
    setText("");
  }

  function toggleDone(id: string) {
    setNotes((current) =>
      current.map((note) =>
        note.id === id ? { ...note, done: !note.done } : note,
      ),
    );
  }

  function changeFilter(next: Filter) {
    setFilter(next);
    setPage(0);
  }

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "open", label: "Open" },
    { id: "done", label: "Done" },
  ];

  const pagerButtonClass =
    "h-9 rounded-md px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:hover:bg-white";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <p className="text-sm font-medium tracking-[0.14em] text-teal-800 uppercase">
          Standup Board
        </p>
        <h1 className="font-display text-3xl tracking-tight text-slate-900 sm:text-4xl">
          Today&apos;s notes
        </h1>
        <p className="max-w-md text-base text-slate-600">
          Add what you did, mark it done, and keep the list in this browser.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 border-b border-slate-200/80 pb-8"
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-700">Name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Alex"
            autoComplete="name"
            className="h-11 rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none ring-teal-700/30 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-700">
            What I did
          </span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Shipped the filter UI and fixed the empty state"
            rows={3}
            className="resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none ring-teal-700/30 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2"
          />
        </label>
        <button
          type="submit"
          className="mt-1 h-11 rounded-md bg-teal-800 px-4 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!name.trim() || !text.trim()}
        >
          Add note
        </button>
      </form>

      <section className="flex flex-1 flex-col gap-4" aria-live="polite">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Filter notes"
        >
          {filters.map((item) => {
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => changeFilter(item.id)}
                className={`h-9 min-w-16 rounded-md px-3 text-sm font-medium transition ${
                  selected
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {visibleNotes.length === 0 ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-2 border border-dashed border-slate-300 bg-white/50 px-5 py-12">
            <p className="font-display text-xl text-slate-900">No notes yet</p>
            <p className="max-w-sm text-sm leading-6 text-slate-600">
              {notes.length === 0
                ? "Add your first standup note above. It will stay on this device."
                : filter === "open"
                  ? "Nothing open right now. Switch to All or Done to see the rest."
                  : "No done notes in this filter. Switch to All or Open to see the rest."}
            </p>
          </div>
        ) : (
          <>
            <nav
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              aria-label="Note pages"
            >
              <p className="text-sm text-slate-600">
                Showing {rangeStart}–{rangeEnd} of {visibleNotes.length}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={pagerButtonClass}
                  onClick={() => setPage(0)}
                  disabled={!canGoPrev}
                >
                  First
                </button>
                <button
                  type="button"
                  className={pagerButtonClass}
                  onClick={() => setPage(currentPage - 1)}
                  disabled={!canGoPrev}
                >
                  Previous 5
                </button>
                <button
                  type="button"
                  className={pagerButtonClass}
                  onClick={() => setPage(currentPage + 1)}
                  disabled={!canGoNext}
                >
                  Next 5
                </button>
                <button
                  type="button"
                  className={pagerButtonClass}
                  onClick={() => setPage(totalPages - 1)}
                  disabled={!canGoNext}
                >
                  Last
                </button>
              </div>
            </nav>

            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {pagedNotes.map((note) => (
                <li
                  key={note.id}
                  className="flex items-start gap-3 py-4 first:pt-3 last:pb-3"
                >
                  <input
                    id={`done-${note.id}`}
                    type="checkbox"
                    checked={note.done}
                    onChange={() => toggleDone(note.id)}
                    className="mt-1 size-4 shrink-0 accent-teal-800"
                  />
                  <label
                    htmlFor={`done-${note.id}`}
                    className="min-w-0 flex-1 cursor-pointer"
                  >
                    <span className="block text-sm font-semibold text-slate-900">
                      {note.name}
                    </span>
                    <span
                      className={`mt-1 block text-sm leading-6 whitespace-pre-wrap ${
                        note.done
                          ? "text-slate-500 line-through"
                          : "text-slate-700"
                      }`}
                    >
                      {note.text}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
