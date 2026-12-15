import { COLOUR_IDS, type Colour } from "@calendar/shared";
import { useEffect, useState } from "react";
import { ApiError } from "../api/errors";
import { updateOwnProfile } from "../api/client";
import "../components/PeopleMarks.css";
import { useSession } from "../session/SessionContext";
import "./ColourPicker.css";

const TAKEN_MESSAGE = "That colour was just taken. Pick another.";
const FAILED_MESSAGE = "Could not save the colour. Check the connection and try again.";

function displayName(colour: Colour): string {
  return colour.charAt(0).toUpperCase() + colour.slice(1);
}

/** Twelve round colour buttons for the device's own colour; colours others hold are crossed out. */
export function ColourPicker({ labelledBy }: { labelledBy: string }) {
  const session = useSession();
  const [justTaken, setJustTaken] = useState<readonly Colour[]>([]);
  const [error, setError] = useState<string>();
  const own = session.names.find((entry) => entry.id === session.nameId)?.colour ?? null;

  // The session's own answer is the truth again once it changes.
  useEffect(() => setJustTaken([]), [session.names]);

  const holders = new Map<Colour, string>();
  for (const entry of session.names) {
    if (entry.id !== session.nameId && entry.colour) holders.set(entry.colour, entry.name);
  }
  for (const colour of justTaken) if (!holders.has(colour)) holders.set(colour, "someone else");

  async function pick(colour: Colour) {
    setError(undefined);
    try {
      session.update(await updateOwnProfile({ colour }));
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "colour_taken") {
        setJustTaken(caught.takenColours ?? [colour]);
        setError(TAKEN_MESSAGE);
      } else {
        setError(FAILED_MESSAGE);
      }
    }
  }

  return (
    <>
      <div className="colour-picker" role="group" aria-labelledby={labelledBy}>
        {COLOUR_IDS.map((colour) => {
          const holder = holders.get(colour);
          const label = holder === undefined ? displayName(colour) : `${displayName(colour)}, used by ${holder}`;
          return (
            <button
              key={colour}
              type="button"
              className={`colour-picker__bubble person-${colour}`}
              aria-pressed={colour === own}
              aria-label={label}
              title={label}
              disabled={holder !== undefined}
              onClick={() => pick(colour)}
            >
              <span className="colour-picker__swatch" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="colour-picker__error">
          {error}
        </p>
      )}
    </>
  );
}
