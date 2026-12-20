import type { CameraItem } from "@calendar/shared";
import { ViewSelector, type SelectorOption } from "../components";
import { PlayIcon } from "../components/icons";
import { clockOf, describeItem, formatLength, groupByHour, itemUrl, matchesFilter, type CameraFilter } from "../lib/cameraItems";
import "./CameraThumbnails.css";

function countText(count: number): string {
  return count === 1 ? "1 item" : `${count} items`;
}

function Picture({ item }: { item: CameraItem }) {
  if (item.kind === "image") {
    return <img src={itemUrl(item)} alt="" loading="lazy" className="camera-thumbs__image" />;
  }
  // The server makes no still frame of a video, so the tile only shows that it is one.
  return (
    <>
      <span aria-hidden="true" className="camera-thumbs__play">
        <PlayIcon />
      </span>
      {item.lengthSeconds !== null && <span className="camera-thumbs__length">{formatLength(item.lengthSeconds)}</span>}
    </>
  );
}

export interface CameraThumbnailsProps {
  /** All the day's items in time order; the filter is applied here. */
  items: readonly CameraItem[];
  filter: CameraFilter;
  onFilter: (filter: CameraFilter) => void;
  /** The file name of the picked item. */
  selectedName?: string;
  onPick: (item: CameraItem) => void;
}

/** The day's items grouped by hour, with an All, Videos and Images filter. */
export function CameraThumbnails({ items, filter, onFilter, selectedName, onPick }: CameraThumbnailsProps) {
  const videoCount = items.filter((item) => item.kind === "video").length;
  const imageCount = items.length - videoCount;
  const options: ReadonlyArray<SelectorOption<CameraFilter>> = [
    { value: "all", label: `All ${items.length}` },
    { value: "video", label: `Videos ${videoCount}`, disabled: videoCount === 0 },
    { value: "image", label: `Images ${imageCount}`, disabled: imageCount === 0 },
  ];
  const hours = groupByHour(items.filter((item) => matchesFilter(item, filter)));

  return (
    <section aria-labelledby="camera-thumbs-title" className="camera-card">
      <div className="camera-card__line">
        <h3 id="camera-thumbs-title" className="camera-card__title">
          Footage by hour
        </h3>
        <div className="camera-thumbs__filter">
          <ViewSelector options={options} value={filter} onChange={onFilter} label="Footage type" />
        </div>
      </div>
      <ol className="camera-thumbs__hours">
        {hours.map((hour) => (
          <li key={hour.label} className="camera-thumbs__hour">
            <h4 className="camera-thumbs__hour-title">
              {hour.label}
              <small>{countText(hour.items.length)}</small>
            </h4>
            <ul className="camera-thumbs__list">
              {hour.items.map((item) => {
                const isSelected = item.name === selectedName;
                return (
                  <li key={item.name}>
                    <button
                      type="button"
                      className={isSelected ? "camera-thumbs__thumb camera-thumbs__thumb--selected" : "camera-thumbs__thumb"}
                      aria-label={describeItem(item)}
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => onPick(item)}
                    >
                      <span className="camera-thumbs__picture">
                        <Picture item={item} />
                      </span>
                      <span className="camera-thumbs__caption">
                        <b>{clockOf(item.time)}</b>
                        <span>{item.kind === "video" ? "Video" : "Image"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
