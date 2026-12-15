import { peopleColourClass } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import { RepeatIcon } from "./icons";
import { PeopleMarks } from "./PeopleMarks";
import "./EventChip.css";

export interface EventChipProps {
  title: string;
  /** Name ids; empty means Everyone. */
  people: readonly number[];
  /** Shown after the marks when given. */
  time?: string;
  /** Marks and time on a row above the title, in place of one line. */
  stacked?: boolean;
  /** Draws the repeat mark, for an occurrence of a series. */
  repeats?: boolean;
  /** The tint alone, for a day a bar is drawn over or a row held open; nothing is written on it. */
  isBlank?: boolean;
}

/** An event's marks, time and title on a tint of the colour of who it is for. */
export function EventChip({ title, people, time, stacked = false, repeats = false, isBlank = false }: EventChipProps) {
  const colourClass = peopleColourClass(people, useSessionNames());
  const classes = ["event-chip", colourClass];
  if (isBlank) {
    return (
      <span className={classes.join(" ")}>
        <span className="event-chip__title">{" "}</span>
      </span>
    );
  }
  if (stacked) classes.push("event-chip--stacked");

  const marks = <PeopleMarks people={people} />;
  const loop = repeats && (
    <span className="event-chip__repeat">
      <RepeatIcon />
    </span>
  );
  const timeText = time && <span className="event-chip__time">{time}</span>;
  return (
    <span className={classes.join(" ")}>
      {stacked ? (
        <span className="event-chip__top">
          {marks}
          {timeText}
          {loop}
        </span>
      ) : (
        <>
          {marks}
          {timeText}
        </>
      )}
      <span className="event-chip__title">{title}</span>
      {!stacked && loop}
    </span>
  );
}
