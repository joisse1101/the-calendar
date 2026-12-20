import { ViewSelector, type SelectorOption } from "../components";
import "./CameraSwitch.css";

export type DayMode = "events" | "camera";

const MODE_OPTIONS: ReadonlyArray<SelectorOption<DayMode>> = [
  { value: "events", label: "Events" },
  { value: "camera", label: "Camera" },
];

export interface CameraSwitchProps {
  mode: DayMode;
  onChange: (mode: DayMode) => void;
}

/** The Events | Camera switch of a day. It keeps its size and place whichever side is chosen. */
export function CameraSwitch({ mode, onChange }: CameraSwitchProps) {
  return (
    <div className="camera-switch">
      <ViewSelector options={MODE_OPTIONS} value={mode} onChange={onChange} label="Show for this day" />
    </div>
  );
}
