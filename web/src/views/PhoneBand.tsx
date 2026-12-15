import type { SessionName } from "@calendar/shared";
import { PeopleIcon } from "../components/icons";
import { dotColourClasses, peopleMarks } from "../lib/eventPeople";
import type { LaneSegment } from "../lib/lanes";
import { hardStops, PEOPLE_COLOURS } from "./phoneColours";
import "../components/PeopleMarks.css";
import "./PhoneBand.css";

/** The tint behind a band, striped top to bottom when several people share the event. */
function bandFill(people: readonly number[], names: readonly SessionName[]): string {
  const tints = dotColourClasses(people, names).map(
    (colourClass) => `color-mix(in srgb, ${PEOPLE_COLOURS[colourClass]} var(--band-mix), var(--bg-surface))`,
  );
  return tints.length === 1 ? tints[0] : `linear-gradient(180deg, ${hardStops(tints, 100, "%")})`;
}

/** Initials in each person's colour, or the group icon for Everyone. */
function BandPeople({ people, names }: { people: readonly number[]; names: readonly SessionName[] }) {
  const { isEveryone, marks, hiddenCount } = peopleMarks(people, names);
  return (
    <span className="phone-band__people">
      {isEveryone && (
        <span className="phone-band__person p-all">
          <PeopleIcon />
        </span>
      )}
      {marks.map((mark) => (
        <span key={mark.id} className={`phone-band__person ${mark.colourClass}`}>
          {mark.text}
        </span>
      ))}
      {hiddenCount > 0 && <span>+{hiddenCount}</span>}
    </span>
  );
}

/**
 * A multi-day event across its days of one week. It is decoration: each day's button names the
 * event, and a tap goes through to it.
 */
export function PhoneBand({ segment, names }: { segment: LaneSegment; names: readonly SessionName[] }) {
  const { item, lane, column, span } = segment;
  const { event, day, days } = item;
  const classes = ["phone-band"];
  if (lane > 0) classes.push("phone-band--second");
  if (day > 1) classes.push("phone-band--from-previous");
  if (day + span - 1 < days) classes.push("phone-band--to-next");
  if (span === 1) classes.push("phone-band--single");
  return (
    <span aria-hidden="true" className={classes.join(" ")} style={{ gridColumn: `${column + 1} / span ${span}` }}>
      <span className="phone-band__fill" style={{ background: bandFill(event.people, names) }} />
      <BandPeople people={event.people} names={names} />
      <span className="phone-band__title">{event.title}</span>
    </span>
  );
}
