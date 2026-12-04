import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  IoIosArrowBack,
  IoIosArrowForward,
  IoIosCalendar,
} from "react-icons/io";
import "./DatePicker.css";

/*
 * Reusable date / month picker.
 *
 *   <DatePicker id="hired" value="2026-11-07" onChange={(iso) => ...} />
 *   <DatePicker id="start" mode="month" value="2024-06" onChange={...} max={thisMonth()} />
 *
 * - `value` / `onChange`: ISO strings ("YYYY-MM-DD", or "YYYY-MM" in month mode), "" when empty.
 * - People can type ("Nov 7, 2026", "11/07/2026", "2026-11-07") or pick from the calendar.
 * - Keyboard: arrows move, PageUp/PageDown change month (Shift: year), Home/End go to
 *   week start/end, Enter picks, Esc closes and returns focus to the calendar button.
 * - Pass the same props you would give an <input> for labelling: id, aria-describedby,
 *   aria-invalid, className (FormField passes its input classes), required, disabled.
 */

// ---------------------------------------------------------------------------
// date helpers (local calendar dates; never converted through UTC)

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const pad = (n) => String(n).padStart(2, "0");

const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const toISOMonth = (y, m) => `${y}-${pad(m + 1)}`;

function fromISO(value) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value || "");
  if (!match) return null;
  return {
    y: Number(match[1]),
    m: Number(match[2]) - 1,
    d: match[3] ? Number(match[3]) : 1,
  };
}

export function todayISO() {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth(), now.getDate());
}
export const thisMonthISO = () => todayISO().slice(0, 7);

function addDays(iso, days) {
  const { y, m, d } = fromISO(iso);
  const date = new Date(y, m, d + days);
  return toISO(date.getFullYear(), date.getMonth(), date.getDate());
}

function addMonths(iso, months, mode) {
  const { y, m, d } = fromISO(iso);
  const target = new Date(y, m + months, 1);
  const ty = target.getFullYear();
  const tm = target.getMonth();
  return mode === "month"
    ? toISOMonth(ty, tm)
    : toISO(ty, tm, Math.min(d, daysIn(ty, tm)));
}

/** "Nov 7, 2026" / "Nov 2026" (DESIGN.md §7). */
export function formatPickerValue(value, mode = "date") {
  const parts = fromISO(value);
  if (!parts) return "";
  const month = MONTHS[parts.m].slice(0, 3);
  return mode === "month"
    ? `${month} ${parts.y}`
    : `${month} ${parts.d}, ${parts.y}`;
}

const longLabel = (iso) => {
  const { y, m, d } = fromISO(iso);
  return `${WEEKDAYS[new Date(y, m, d).getDay()]}, ${MONTHS[m]} ${d}, ${y}`;
};

/** Typed text -> ISO string, '' for empty, null when it cannot be read. */
export function parsePickerText(text, mode = "date") {
  const t = String(text || "")
    .trim()
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\s+/g, " ");
  if (!t) return "";
  let y;
  let m;
  let d = 1;
  let match;
  if ((match = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(t))) {
    y = Number(match[1]);
    m = Number(match[2]) - 1;
    d = match[3] ? Number(match[3]) : 1;
  } else if (
    mode === "date" &&
    (match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))
  ) {
    m = Number(match[1]) - 1;
    d = Number(match[2]);
    y = Number(match[3]); // MM/DD/YYYY
  } else if (mode === "month" && (match = /^(\d{1,2})[/.-](\d{4})$/.exec(t))) {
    m = Number(match[1]) - 1;
    y = Number(match[2]);
  } else if (
    (match = /^(?:(\d{1,2}) )?([a-z]{3,})\.? (?:(\d{1,2}) )?(\d{4})$/.exec(t))
  ) {
    // "Nov 7 2026", "7 November 2026", "Nov 2026" (month mode). Nothing else may be in the text.
    const [, dayBefore, word, dayAfter, year] = match;
    m = MONTHS.findIndex((name) => name.toLowerCase().startsWith(word));
    y = Number(year);
    const day = dayBefore || dayAfter;
    if (m < 0 || (dayBefore && dayAfter)) return null;
    if (mode === "date") {
      if (!day) return null;
      d = Number(day);
    } else if (day) {
      return null;
    }
  } else {
    return null;
  }
  if (!(m >= 0 && m <= 11) || y < 1000 || d < 1 || d > daysIn(y, m))
    return null;
  return mode === "month" ? toISOMonth(y, m) : toISO(y, m, d);
}

const clip = (iso, mode) =>
  iso ? iso.slice(0, mode === "month" ? 7 : 10) : "";

function outOfRange(iso, min, max, mode) {
  const lo = clip(min, mode);
  const hi = clip(max, mode);
  return Boolean((lo && iso < lo) || (hi && iso > hi));
}

function clampTo(iso, min, max, mode) {
  const lo = clip(min, mode);
  const hi = clip(max, mode);
  if (lo && iso < lo) return lo;
  if (hi && iso > hi) return hi;
  return iso;
}

// ---------------------------------------------------------------------------
// calendar popover

const Calendar = ({
  mode,
  value,
  min,
  max,
  onPick,
  onClose,
  anchorRef,
  popoverRef,
  labelledBy,
}) => {
  const moveFocus = useRef(true);
  const start = clampTo(
    value || (mode === "month" ? thisMonthISO() : todayISO()),
    min,
    max,
    mode,
  );
  const [focus, setFocus] = useState(start);
  const [position, setPosition] = useState({ top: -9999, left: -9999 });
  const headingId = useId();

  const view = fromISO(focus);
  const today = todayISO();
  const current = mode === "month" ? today.slice(0, 7) : today;
  const thisYear = Number(today.slice(0, 4));
  const minYear = min ? Number(min.slice(0, 4)) : thisYear - 100;
  const maxYear = max ? Number(max.slice(0, 4)) : thisYear + 10;
  const years = [];
  for (
    let y = Math.max(maxYear, view.y);
    y >= Math.min(minYear, view.y);
    y -= 1
  )
    years.push(y);

  // Place under the field, flip above when there is no room, keep inside the viewport.
  const place = useCallback(() => {
    const anchor = anchorRef.current;
    const popover = popoverRef.current;
    if (!anchor || !popover) return;
    const rect = anchor.getBoundingClientRect();
    const gap = 4;
    const margin = 8;
    const width = popover.offsetWidth;
    const height = popover.offsetHeight;
    const left = Math.min(
      Math.max(margin, rect.left),
      window.innerWidth - width - margin,
    );
    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - margin) {
      const above = rect.top - gap - height;
      top =
        above >= margin
          ? above
          : Math.max(margin, window.innerHeight - height - margin);
    }
    setPosition({ top, left: Math.max(margin, left) });
  }, [anchorRef, popoverRef]);

  useLayoutEffect(() => {
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [place, focus]);

  // Move DOM focus to the active cell after keyboard navigation or on open.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    popoverRef.current
      ?.querySelector(`[data-value="${focus}"]`)
      ?.focus({ preventScroll: true });
  }, [focus, popoverRef]);

  const go = (next, { keepFocus = false } = {}) => {
    moveFocus.current = !keepFocus;
    setFocus(clampTo(next, min, max, mode));
  };

  const onCellKeyDown = (event) => {
    const step =
      mode === "month"
        ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
        : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next = null;
    if (event.key in step) {
      next =
        mode === "month"
          ? addMonths(focus, step[event.key], mode)
          : addDays(focus, step[event.key]);
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      const sign = event.key === "PageUp" ? -1 : 1;
      next = addMonths(
        focus,
        sign * (mode === "month" || event.shiftKey ? 12 : 1),
        mode,
      );
    } else if (event.key === "Home" || event.key === "End") {
      if (mode === "month") {
        next = toISOMonth(view.y, event.key === "Home" ? 0 : 11);
      } else {
        const weekday = new Date(view.y, view.m, view.d).getDay();
        next = addDays(focus, event.key === "Home" ? -weekday : 6 - weekday);
      }
    }
    if (next) {
      event.preventDefault();
      go(next);
    }
  };

  const onPopoverKeyDown = (event) => {
    if (event.key === "Escape") {
      // preventDefault also stops a surrounding <dialog> from closing.
      event.preventDefault();
      event.stopPropagation();
      onClose({ returnFocus: true });
    }
  };

  const pick = (iso) => {
    if (outOfRange(iso, min, max, mode)) return;
    onPick(iso);
  };

  const cell = (iso, label) => {
    const disabled = outOfRange(iso, min, max, mode);
    const selected = iso === value;
    const isCurrent = iso === current;
    return (
      <button
        type="button"
        data-value={iso}
        tabIndex={iso === focus ? 0 : -1}
        aria-pressed={selected}
        aria-current={isCurrent ? "date" : undefined}
        aria-disabled={disabled || undefined}
        aria-label={`${mode === "month" ? `${MONTHS[fromISO(iso).m]} ${fromISO(iso).y}` : longLabel(iso)}${isCurrent ? (mode === "month" ? ", this month" : ", today") : ""}`}
        className={`datepicker__cell${selected ? " is-selected" : ""}${isCurrent ? " is-current" : ""}${disabled ? " is-disabled" : ""}`}
        onClick={() => pick(iso)}
        onKeyDown={onCellKeyDown}
        onFocus={() => iso !== focus && setFocus(iso)}
      >
        {label}
      </button>
    );
  };

  // Day grid: weeks start on Sunday; days outside the month are blank.
  const weeks = [];
  if (mode === "date") {
    const lead = new Date(view.y, view.m, 1).getDay();
    const total = daysIn(view.y, view.m);
    let week = Array(lead).fill(null);
    for (let d = 1; d <= total; d += 1) {
      week.push(d);
      if (week.length === 7) {
        weeks.push(week);
        week = [];
      }
    }
    if (week.length)
      weeks.push([...week, ...Array(7 - week.length).fill(null)]);
  }

  // Disable previous/next when the whole previous/next month (or year) is out of range.
  const prevMonth = toISOMonth(
    new Date(view.y, view.m - 1, 1).getFullYear(),
    new Date(view.y, view.m - 1, 1).getMonth(),
  );
  const nextMonth = toISOMonth(
    new Date(view.y, view.m + 1, 1).getFullYear(),
    new Date(view.y, view.m + 1, 1).getMonth(),
  );
  const prevLimit =
    mode === "month"
      ? Boolean(min) && view.y - 1 < Number(min.slice(0, 4))
      : Boolean(min) && prevMonth < min.slice(0, 7);
  const nextLimit =
    mode === "month"
      ? Boolean(max) && view.y + 1 > Number(max.slice(0, 4))
      : Boolean(max) && nextMonth > max.slice(0, 7);
  const unit = mode === "month" ? "year" : "month";

  return (
    <div
      ref={popoverRef}
      className="datepicker__popover"
      role="dialog"
      aria-modal="false"
      aria-labelledby={labelledBy}
      tabIndex={-1}
      style={{ top: position.top, left: position.left }}
      onKeyDown={onPopoverKeyDown}
    >
      <div className="datepicker__header">
        <button
          type="button"
          className="datepicker__nav"
          aria-label={`Previous ${unit}`}
          disabled={prevLimit}
          onClick={() =>
            go(addMonths(focus, mode === "month" ? -12 : -1, mode), {
              keepFocus: true,
            })
          }
        >
          <IoIosArrowBack aria-hidden="true" />
        </button>
        <div className="datepicker__selects">
          {mode === "date" && (
            <select
              aria-label="Month"
              className="datepicker__select datepicker__select--month"
              value={view.m}
              onChange={(event) =>
                go(
                  toISO(
                    view.y,
                    Number(event.target.value),
                    Math.min(
                      view.d,
                      daysIn(view.y, Number(event.target.value)),
                    ),
                  ),
                  { keepFocus: true },
                )
              }
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Year"
            className={`datepicker__select${mode === "date" ? " datepicker__select--year" : ""}`}
            value={view.y}
            onChange={(event) => {
              const y = Number(event.target.value);
              go(
                mode === "month"
                  ? toISOMonth(y, view.m)
                  : toISO(y, view.m, Math.min(view.d, daysIn(y, view.m))),
                { keepFocus: true },
              );
            }}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="datepicker__nav"
          aria-label={`Next ${unit}`}
          disabled={nextLimit}
          onClick={() =>
            go(addMonths(focus, mode === "month" ? 12 : 1, mode), {
              keepFocus: true,
            })
          }
        >
          <IoIosArrowForward aria-hidden="true" />
        </button>
      </div>

      <p id={headingId} className="datepicker__sr" aria-live="polite">
        {mode === "month" ? view.y : `${MONTHS[view.m]} ${view.y}`}
      </p>

      {mode === "date" ? (
        <table className="datepicker__grid" aria-labelledby={headingId}>
          <thead>
            <tr>
              {WEEKDAYS.map((name) => (
                <th key={name} scope="col" abbr={name}>
                  {name.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, row) => (
              <tr key={row}>
                {week.map((day, col) => (
                  <td key={col}>
                    {day ? cell(toISO(view.y, view.m, day), day) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div
          className="datepicker__months"
          role="group"
          aria-labelledby={headingId}
        >
          {MONTHS.map((name, index) => (
            <div key={name}>
              {cell(toISOMonth(view.y, index), name.slice(0, 3))}
            </div>
          ))}
        </div>
      )}

      <div className="datepicker__footer">
        <button
          type="button"
          className="datepicker__link"
          disabled={outOfRange(current, min, max, mode)}
          onClick={() => pick(current)}
        >
          {mode === "month" ? "This month" : "Today"}
        </button>
        <button
          type="button"
          className="datepicker__link"
          onClick={() => onPick("")}
        >
          Clear
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// field

export const DatePicker = ({
  id,
  value = "",
  onChange,
  mode = "date",
  min,
  max,
  disabled = false,
  required = false,
  name,
  className = "",
  placeholder,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
}) => {
  const wrapperRef = useRef(null);
  const popoverRef = useRef(null);
  const toggleRef = useRef(null);
  const popoverHost = useRef(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(formatPickerValue(value, mode));
  const [typingError, setTypingError] = useState("");
  const errorId = useId();
  const popoverLabelId = useId();

  // Follow outside changes to `value` (loading saved data, clearing a form).
  useEffect(() => {
    setText(formatPickerValue(value, mode));
    setTypingError("");
  }, [value, mode]);

  const example = mode === "month" ? "Nov 2026" : "Nov 7, 2026";

  const commitText = () => {
    const parsed = parsePickerText(text, mode);
    if (parsed === null) {
      setTypingError(
        `Enter a ${mode === "month" ? "month" : "date"} like ${example}, or use the calendar.`,
      );
      return;
    }
    if (parsed && outOfRange(parsed, min, max, mode)) {
      const bounds = [
        min && `on or after ${formatPickerValue(clip(min, mode), mode)}`,
        max && `on or before ${formatPickerValue(clip(max, mode), mode)}`,
      ]
        .filter(Boolean)
        .join(" and ");
      setTypingError(
        `Choose a ${mode === "month" ? "month" : "date"} ${bounds}.`,
      );
      return;
    }
    setTypingError("");
    setText(formatPickerValue(parsed, mode));
    if (parsed !== value) onChange?.(parsed);
  };

  const close = useCallback(({ returnFocus = false } = {}) => {
    setOpen(false);
    if (returnFocus) toggleRef.current?.focus();
  }, []);

  const openCalendar = () => {
    if (disabled) return;
    popoverHost.current =
      wrapperRef.current?.closest("dialog") || document.body;
    setOpen(true);
  };

  // Close when clicking or focusing outside the field and its calendar.
  useEffect(() => {
    if (!open) return undefined;
    const inside = (node) =>
      wrapperRef.current?.contains(node) || popoverRef.current?.contains(node);
    const onOutside = (event) => !inside(event.target) && close();
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("focusin", onOutside, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("focusin", onOutside, true);
    };
  }, [open, close]);

  const pick = (iso) => {
    setTypingError("");
    setText(formatPickerValue(iso, mode));
    if (iso !== value) onChange?.(iso);
    close({ returnFocus: true });
  };

  const describedByAll =
    [describedBy, typingError ? errorId : null].filter(Boolean).join(" ") ||
    undefined;
  const buttonLabel = `${mode === "month" ? "Choose month" : "Choose date"}${value ? `, selected ${formatPickerValue(value, mode)}` : ""}`;

  return (
    <div
      className="datepicker"
      ref={wrapperRef}
      onKeyDown={(event) => {
        // Esc on the field or its button closes the calendar, not a surrounding dialog.
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          close({ returnFocus: event.target === toggleRef.current });
        }
      }}
    >
      <div className="datepicker__control">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="text"
          autoComplete="off"
          className={`datepicker__input ${className}`}
          placeholder={placeholder ?? `e.g. ${example}`}
          value={text}
          disabled={disabled}
          required={required}
          aria-describedby={describedByAll}
          aria-invalid={typingError || ariaInvalid ? "true" : undefined}
          onChange={(event) => setText(event.target.value)}
          onBlur={commitText}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitText();
            } else if (event.key === "ArrowDown" && event.altKey) {
              event.preventDefault();
              openCalendar();
            }
          }}
        />
        <button
          ref={toggleRef}
          type="button"
          className="datepicker__toggle"
          aria-label={buttonLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => (open ? close() : openCalendar())}
        >
          <IoIosCalendar aria-hidden="true" />
        </button>
      </div>
      {typingError && (
        <p id={errorId} className="datepicker__error">
          <span aria-hidden="true">⚠ </span>
          {typingError}
        </p>
      )}
      {open &&
        popoverHost.current &&
        createPortal(
          <>
            <span id={popoverLabelId} className="datepicker__sr">
              {mode === "month" ? "Choose month" : "Choose date"}
            </span>
            <Calendar
              mode={mode}
              value={value}
              min={min}
              max={max}
              onPick={pick}
              onClose={close}
              anchorRef={wrapperRef}
              popoverRef={popoverRef}
              labelledBy={popoverLabelId}
            />
          </>,
          popoverHost.current,
        )}
    </div>
  );
};
