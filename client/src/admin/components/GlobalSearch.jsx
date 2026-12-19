import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuLoaderCircle, LuSearch, LuX } from "react-icons/lu";
import { api } from "../../api.js";
import { StaffAvatar } from "../../components/StaffAvatar.jsx";
import { ROLE_LABELS, USER_STATUS_LABELS } from "../../utils/roles.js";
import "./GlobalSearch.css";

/* Header search over applicants, employees and (for managers) staff names.
   WAI-ARIA combobox with a grouped listbox. The server decides which groups a
   role may see; this component only renders what comes back.

   Props
   - autoFocus: focus the field on mount (phone search mode).
   - onDone:    called when the user is finished (a result was chosen, or Esc on an
                empty field), so a parent can close a temporary search bar. */

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;
const GROUPS = [
  { key: "applicants", label: "Applicants" },
  { key: "employees", label: "Employees" },
  { key: "staff", label: "Staff" },
];

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/** Underlines the typed words inside a name. */
const Highlight = ({ text, query }) => {
  const terms = query
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return text;
  return text
    .split(new RegExp(`(${terms.join("|")})`, "ig"))
    .map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part));
};

/** Turns an API row into what the list needs: label lines and where it goes. */
function describe(kind, item) {
  if (kind === "applicants") {
    return {
      sub: [item.position, item.status].filter(Boolean).join(" · "),
      to: `/admin/applications/${item.applicationId}`,
    };
  }
  if (kind === "employees") {
    const status = USER_STATUS_LABELS[item.status] || "Employee";
    return {
      sub: [status, item.position].filter(Boolean).join(" · "),
      to: item.applicationId
        ? `/admin/applications/${item.applicationId}`
        : null,
    };
  }
  return {
    sub: ROLE_LABELS[item.role] || item.role,
    to: `/admin/staff?highlight=${item.id}`,
  };
}

export const GlobalSearch = ({ autoFocus = false, onDone }) => {
  const id = useId();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("idle"); // idle | loading | done | error
  const [data, setData] = useState({});
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const q = query.trim();

  // Flat, ordered list of rows (the order shown), used for keyboard movement.
  const rows = useMemo(
    () =>
      GROUPS.flatMap(({ key }) =>
        (data[key] || []).map((item) => ({
          ...item,
          kind: key,
          ...describe(key, item),
        })),
      ),
    [data],
  );
  const groups = GROUPS.map((group) => ({
    ...group,
    items: rows.filter((row) => row.kind === group.key),
  })).filter((group) => group.items.length);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  // Debounced search; a newer keystroke cancels the request still in flight.
  useEffect(() => {
    if (q.length < MIN_CHARS) {
      setState("idle");
      setData({});
      setActive(-1);
      return undefined;
    }
    setState("loading");
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.searchPeople(q, { signal: controller.signal }).then(
        (result) => {
          setData(result);
          setState("done");
          const total = GROUPS.reduce(
            (sum, { key }) => sum + (result[key]?.length || 0),
            0,
          );
          setActive(total ? 0 : -1);
        },
        () => {
          if (controller.signal.aborted) return;
          setData({});
          setState("error");
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  // "/" jumps to the visible search field (not while typing somewhere else).
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey)
        return;
      if (
        /^(input|textarea|select)$/i.test(event.target.tagName) ||
        event.target.isContentEditable
      )
        return;
      if (!inputRef.current || inputRef.current.offsetParent === null) return;
      event.preventDefault();
      inputRef.current.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const away = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const choose = (row) => {
    if (!row.to) return; // an employee with no application on file has nowhere to go
    setOpen(false);
    setQuery("");
    navigate(row.to);
    onDone?.();
  };

  const listId = `${id}-list`;
  const showPanel = open && q.length >= MIN_CHARS;
  const activeRow = rows[active];
  const status =
    state === "loading"
      ? "Searching"
      : state === "error"
        ? "Search failed"
        : state === "done"
          ? rows.length
            ? `${rows.length} result${rows.length === 1 ? "" : "s"}`
            : "No people found"
          : "";

  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      if (showPanel) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      } else if (query) {
        setQuery("");
      } else {
        onDone?.();
      }
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!rows.length) return;
      event.preventDefault();
      setOpen(true);
      setActive((index) =>
        event.key === "ArrowDown"
          ? (index + 1) % rows.length
          : (index - 1 + rows.length) % rows.length,
      );
    } else if (event.key === "Enter" && showPanel && activeRow) {
      event.preventDefault();
      choose(activeRow);
    }
  };

  let position = -1;
  return (
    <div className="gsearch" ref={rootRef}>
      <div className="gsearch__field">
        <LuSearch className="gsearch__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          autoComplete="off"
          className="gsearch__input"
          placeholder="Search applicants, employees, staff"
          aria-label="Search people"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && activeRow
              ? `${id}-${activeRow.kind}-${activeRow.id}`
              : undefined
          }
          maxLength={80}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {state === "loading" ? (
          <span className="gsearch__end" aria-hidden="true">
            <LuLoaderCircle className="gsearch__spin" />
          </span>
        ) : query ? (
          <button
            type="button"
            className="gsearch__end"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <LuX aria-hidden="true" />
          </button>
        ) : (
          <span className="gsearch__end" aria-hidden="true">
            <span className="gsearch__key">/</span>
          </span>
        )}
      </div>
      <p className="gsearch__sr" role="status" aria-live="polite">
        {status}
      </p>

      {showPanel && (
        <div
          className="gsearch__panel"
          id={listId}
          role="listbox"
          aria-label="Search results"
        >
          {state === "error" && (
            <p className="gsearch__state gsearch__state--error">
              Search failed. Check your connection and try again.
            </p>
          )}
          {state === "loading" && !rows.length && (
            <p className="gsearch__state">Searching…</p>
          )}
          {state === "done" && !rows.length && (
            <p className="gsearch__state">No people found for “{q}”.</p>
          )}
          {groups.map((group) => (
            <ul
              key={group.key}
              className="gsearch__group"
              role="group"
              aria-label={group.label}
            >
              <li role="presentation">
                <p className="gsearch__heading" aria-hidden="true">
                  {group.label}
                </p>
              </li>
              {group.items.map((row) => {
                position += 1;
                const mine = position;
                return (
                  <li
                    key={`${row.kind}-${row.id}`}
                    id={`${id}-${row.kind}-${row.id}`}
                    role="option"
                    aria-selected={mine === active}
                    aria-disabled={row.to ? undefined : true}
                    className="gsearch__option"
                    onPointerMove={() => setActive(mine)}
                    onClick={() => choose(row)}
                  >
                    {row.kind === "staff" ? (
                      <StaffAvatar variant={row.avatar} size="sm" />
                    ) : (
                      <span className="gsearch__initials" aria-hidden="true">
                        {initialsOf(row.name)}
                      </span>
                    )}
                    <span className="gsearch__text">
                      <span className="gsearch__name">
                        <Highlight text={row.name} query={q} />
                      </span>
                      <span className="gsearch__sub">
                        {row.to
                          ? row.sub
                          : `${row.sub} · no application on file`}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
};
